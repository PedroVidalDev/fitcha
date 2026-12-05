package services

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fmt"
	"io"
	"math"
	"net/http"
	"os"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	progressAnalysisFreeCooldownDays = 20
	progressAnalysisTemperature      = 0.25
)

var (
	ErrProgressAnalysisNotFound           = errors.New("analise de progresso nao encontrada")
	ErrProgressAnalysisInsufficientData   = errors.New("registre ao menos 2 dias de treino nos ultimos 60 dias para gerar uma analise")
	ErrProgressAnalysisNoQuotaOrCredits   = errors.New("sua analise gratuita ainda esta em recarga e voce nao possui creditos suficientes")
	ErrProgressAnalysisOpenAINotAvailable = errors.New("configure OPENAI_API_KEY para gerar analises de progresso com IA")
)

type ProgressAnalysisQuotaStatus struct {
	FreeAvailable          bool
	NextFreeAt             *time.Time
	DaysUntilNextFree      int
	UserCredits            int
	CanAnalyze             bool
	RequiresCredit         bool
	LoggedWorkoutDays60d   int
	MinWorkoutDaysRequired int
	LatestAnalysis         *models.ProgressAnalysis
}

type GenerateProgressAnalysisResult struct {
	Analysis         models.ProgressAnalysis
	RemainingCredits int
	Quota            ProgressAnalysisQuotaStatus
}

type ProgressAnalysisService struct {
	db           *gorm.DB
	analyses     repositories.IProgressAnalysisRepository
	users        repositories.IUserRepository
	history      repositories.IHistoryRepository
	userMachines repositories.IUserMachineRepository
	httpClient   *http.Client
	apiKey       string
	model        string
	knowledge    progressAnalysisKnowledge
}

func NewProgressAnalysisService(
	db *gorm.DB,
	analyses repositories.IProgressAnalysisRepository,
	users repositories.IUserRepository,
	history repositories.IHistoryRepository,
	userMachines repositories.IUserMachineRepository,
) *ProgressAnalysisService {
	model := strings.TrimSpace(os.Getenv("OPENAI_MODEL"))
	if model == "" {
		model = defaultAIWorkoutModel
	}

	return &ProgressAnalysisService{
		db:           db,
		analyses:     analyses,
		users:        users,
		history:      history,
		userMachines: userMachines,
		httpClient:   &http.Client{Timeout: 60 * time.Second},
		apiKey:       strings.TrimSpace(os.Getenv("OPENAI_API_KEY")),
		model:        model,
		knowledge:    mustLoadProgressAnalysisKnowledge(),
	}
}

func (s *ProgressAnalysisService) GetStatus(userID uint) (ProgressAnalysisQuotaStatus, error) {
	now := time.Now().UTC()

	user, err := s.users.FindByID(userID)
	if err != nil {
		return ProgressAnalysisQuotaStatus{}, errors.New("usuario nao encontrado")
	}

	latestFree, err := s.analyses.FindLatestFreeByUserID(userID)
	if err != nil {
		return ProgressAnalysisQuotaStatus{}, err
	}

	latest, err := s.analyses.FindLatestByUserID(userID)
	if err != nil {
		return ProgressAnalysisQuotaStatus{}, err
	}

	since := now.AddDate(0, 0, -progressAnalysisWindowDays)
	loggedDays, err := s.analyses.CountDistinctWorkoutDaysSince(userID, since)
	if err != nil {
		return ProgressAnalysisQuotaStatus{}, err
	}

	return buildProgressAnalysisQuotaStatus(now, user.Credits, latestFree, latest, loggedDays), nil
}

func (s *ProgressAnalysisService) ListByUserID(userID uint, page int, limit int) ([]models.ProgressAnalysis, int64, error) {
	return s.analyses.FindPageByUserID(userID, page, limit)
}

func (s *ProgressAnalysisService) GetByID(userID uint, analysisID string) (models.ProgressAnalysis, error) {
	analysis, err := s.analyses.FindByIDAndUserID(strings.TrimSpace(analysisID), userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.ProgressAnalysis{}, ErrProgressAnalysisNotFound
		}
		return models.ProgressAnalysis{}, err
	}

	return analysis, nil
}

func (s *ProgressAnalysisService) Generate(ctx context.Context, userID uint, rawLocale string) (GenerateProgressAnalysisResult, error) {
	if s.apiKey == "" {
		return GenerateProgressAnalysisResult{}, ErrProgressAnalysisOpenAINotAvailable
	}

	locale := normalizeProgressAnalysisLocale(rawLocale)
	now := time.Now().UTC()

	user, err := s.users.FindByID(userID)
	if err != nil {
		return GenerateProgressAnalysisResult{}, errors.New("usuario nao encontrado")
	}

	latestFree, err := s.analyses.FindLatestFreeByUserID(userID)
	if err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	freeAvailable, _, _ := evaluateFreeQuota(now, latestFree)
	if !freeAvailable && user.Credits <= 0 {
		return GenerateProgressAnalysisResult{}, ErrProgressAnalysisNoQuotaOrCredits
	}

	userMachines, err := s.userMachines.FindByUserID(userID)
	if err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	allEntries, err := s.history.FindByUserID(userID)
	if err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	dataset := buildProgressAnalysisDataset(now, userMachines, allEntries)
	if dataset.Snapshot.WorkoutDaysCount < progressAnalysisMinWorkoutDays {
		return GenerateProgressAnalysisResult{}, ErrProgressAnalysisInsufficientData
	}

	aiOutput, err := s.requestOpenAIProgressAnalysis(ctx, dataset, locale)
	if err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	if err := mapProgressAnalysisContextError(ctx.Err()); err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	analysisID, err := generateID()
	if err != nil {
		return GenerateProgressAnalysisResult{}, err
	}

	var saved models.ProgressAnalysis
	remainingCredits := user.Credits

	err = s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		txAnalyses := repositories.NewProgressAnalysisRepository(tx)
		txUsers := repositories.NewUserRepository(tx)

		lockedUser, err := txAnalyses.LockUserForQuotaCheck(userID)
		if err != nil {
			return err
		}

		txLatestFree, err := txAnalyses.FindLatestFreeByUserID(userID)
		if err != nil {
			return err
		}

		txNow := time.Now().UTC()
		txFreeAvailable, _, _ := evaluateFreeQuota(txNow, txLatestFree)
		usedFreeQuota := false

		if txFreeAvailable {
			usedFreeQuota = true
			remainingCredits = lockedUser.Credits
		} else {
			updatedUser, err := txUsers.ConsumeCredit(userID)
			if err != nil {
				return err
			}
			remainingCredits = updatedUser.Credits
		}

		record := models.ProgressAnalysis{
			ID:              analysisID,
			UserID:          userID,
			Score:           aiOutput.Score,
			StatusKey:       aiOutput.StatusKey,
			Overview:        aiOutput.Overview,
			Strengths:       models.StringList(aiOutput.Strengths),
			Weaknesses:      models.StringList(aiOutput.Weaknesses),
			Tips:            models.StringList(aiOutput.Tips),
			MetricsSnapshot: dataset.Snapshot,
			UsedFreeQuota:   usedFreeQuota,
			Locale:          locale,
		}

		created, err := txAnalyses.Create(record)
		if err != nil {
			return err
		}

		saved = created
		return nil
	})
	if err != nil {
		if errors.Is(err, repositories.ErrInsufficientCredits) {
			return GenerateProgressAnalysisResult{}, ErrProgressAnalysisNoQuotaOrCredits
		}
		return GenerateProgressAnalysisResult{}, err
	}

	updatedLatestFree := latestFree
	if saved.UsedFreeQuota {
		copySaved := saved
		updatedLatestFree = &copySaved
	}

	copyLatest := saved
	quota := buildProgressAnalysisQuotaStatus(
		time.Now().UTC(),
		remainingCredits,
		updatedLatestFree,
		&copyLatest,
		dataset.Snapshot.WorkoutDaysCount,
	)

	return GenerateProgressAnalysisResult{
		Analysis:         saved,
		RemainingCredits: remainingCredits,
		Quota:            quota,
	}, nil
}

func buildProgressAnalysisQuotaStatus(
	now time.Time,
	userCredits int,
	latestFree *models.ProgressAnalysis,
	latest *models.ProgressAnalysis,
	loggedDays60d int,
) ProgressAnalysisQuotaStatus {
	freeAvailable, nextFreeAt, daysUntilNextFree := evaluateFreeQuota(now, latestFree)
	hasEnoughData := loggedDays60d >= progressAnalysisMinWorkoutDays
	requiresCredit := !freeAvailable
	canAnalyze := hasEnoughData && (freeAvailable || userCredits > 0)

	return ProgressAnalysisQuotaStatus{
		FreeAvailable:          freeAvailable,
		NextFreeAt:             nextFreeAt,
		DaysUntilNextFree:      daysUntilNextFree,
		UserCredits:            userCredits,
		CanAnalyze:             canAnalyze,
		RequiresCredit:         requiresCredit,
		LoggedWorkoutDays60d:   loggedDays60d,
		MinWorkoutDaysRequired: progressAnalysisMinWorkoutDays,
		LatestAnalysis:         latest,
	}
}

func evaluateFreeQuota(now time.Time, latestFree *models.ProgressAnalysis) (bool, *time.Time, int) {
	if latestFree == nil {
		return true, nil, 0
	}

	cooldown := time.Duration(progressAnalysisFreeCooldownDays) * 24 * time.Hour
	nextFree := latestFree.CreatedAt.UTC().Add(cooldown)
	if !now.UTC().Before(nextFree) {
		return true, nil, 0
	}

	remaining := nextFree.Sub(now.UTC())
	daysRemaining := int(math.Ceil(remaining.Hours() / 24.0))
	if daysRemaining < 1 {
		daysRemaining = 1
	}

	return false, &nextFree, daysRemaining
}

type progressAnalysisAIResult struct {
	Score      int      `json:"score"`
	StatusKey  string   `json:"statusKey"`
	Overview   string   `json:"overview"`
	Strengths  []string `json:"strengths"`
	Weaknesses []string `json:"weaknesses"`
	Tips       []string `json:"tips"`
}

type progressAnalysisOpenAIRequest struct {
	Model          string                               `json:"model"`
	Messages       []progressAnalysisOpenAIMessage      `json:"messages"`
	Temperature    float64                              `json:"temperature"`
	ResponseFormat progressAnalysisOpenAIResponseFormat `json:"response_format"`
}

type progressAnalysisOpenAIMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type progressAnalysisOpenAIResponseFormat struct {
	Type       string                           `json:"type"`
	JSONSchema progressAnalysisOpenAIJSONSchema `json:"json_schema"`
}

type progressAnalysisOpenAIJSONSchema struct {
	Name   string         `json:"name"`
	Strict bool           `json:"strict"`
	Schema map[string]any `json:"schema"`
}

type progressAnalysisOpenAIResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
			Refusal string `json:"refusal"`
		} `json:"message"`
	} `json:"choices"`
}

func (s *ProgressAnalysisService) requestOpenAIProgressAnalysis(
	ctx context.Context,
	dataset progressAnalysisDataset,
	locale string,
) (progressAnalysisAIResult, error) {
	datasetJSON, err := json.Marshal(dataset)
	if err != nil {
		return progressAnalysisAIResult{}, err
	}

	systemPrompt := buildProgressAnalysisSystemPrompt(s.knowledge, locale)
	userPrompt := fmt.Sprintf(
		"Analise os dados reais de treino abaixo referentes aos ultimos %d dias (comparando os ultimos 30 dias com os 30 dias anteriores e os recordes historicos) e gere o diagnostico estruturado em JSON.\n\nDados do usuario (JSON):\n%s",
		progressAnalysisWindowDays,
		string(datasetJSON),
	)

	payload := progressAnalysisOpenAIRequest{
		Model:       s.model,
		Temperature: progressAnalysisTemperature,
		Messages: []progressAnalysisOpenAIMessage{
			{Role: "system", Content: systemPrompt},
			{Role: "user", Content: userPrompt},
		},
		ResponseFormat: buildProgressAnalysisResponseFormat(),
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return progressAnalysisAIResult{}, err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, openAIChatCompletionsURL, bytes.NewReader(body))
	if err != nil {
		return progressAnalysisAIResult{}, err
	}

	req.Header.Set("Authorization", "Bearer "+s.apiKey)
	req.Header.Set("Content-Type", "application/json")

	resp, err := s.httpClient.Do(req)
	if err != nil {
		if ctxErr := mapProgressAnalysisContextError(ctx.Err()); ctxErr != nil {
			return progressAnalysisAIResult{}, ctxErr
		}
		return progressAnalysisAIResult{}, errors.New("falha ao conectar com a API da OpenAI")
	}
	defer resp.Body.Close()

	rawBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return progressAnalysisAIResult{}, err
	}

	if resp.StatusCode >= http.StatusBadRequest {
		return progressAnalysisAIResult{}, fmt.Errorf("falha na OpenAI: %s", extractOpenAIError(rawBody))
	}

	var completion progressAnalysisOpenAIResponse
	if err := json.Unmarshal(rawBody, &completion); err != nil {
		return progressAnalysisAIResult{}, errors.New("nao foi possivel interpretar a resposta da OpenAI")
	}

	if len(completion.Choices) == 0 {
		return progressAnalysisAIResult{}, errors.New("a OpenAI nao retornou uma analise valida")
	}

	if refusal := strings.TrimSpace(completion.Choices[0].Message.Refusal); refusal != "" {
		return progressAnalysisAIResult{}, fmt.Errorf("a OpenAI recusou a analise: %s", refusal)
	}

	rawContent := strings.TrimSpace(completion.Choices[0].Message.Content)
	if rawContent == "" {
		return progressAnalysisAIResult{}, errors.New("a OpenAI retornou uma analise vazia")
	}

	var parsed progressAnalysisAIResult
	if err := json.Unmarshal([]byte(rawContent), &parsed); err != nil {
		return progressAnalysisAIResult{}, errors.New("nao foi possivel ler o JSON retornado pela analise")
	}

	return sanitizeProgressAnalysisAIResult(parsed), nil
}

func buildProgressAnalysisSystemPrompt(knowledge progressAnalysisKnowledge, locale string) string {
	languageInstruction := "Escreva todos os textos (overview, strengths, weaknesses, tips) em Portugues do Brasil natural, claro e direto."
	switch locale {
	case "en-US":
		languageInstruction = "Write all text fields (overview, strengths, weaknesses, tips) in natural, clear, direct English (US)."
	case "es-ES":
		languageInstruction = "Escribe todos los textos (overview, strengths, weaknesses, tips) en Espanol natural, claro y directo."
	}

	return strings.Join([]string{
		"Voce e um treinador de musculacao baseado em evidencias cientificas especialista em analise de progresso de treino.",
		languageInstruction,
		"Mantenha o campo statusKey EXATAMENTE como uma destas chaves canonicas em ingles: peak, progress, steady, plateau, regression.",
		"A nota score deve ser um inteiro de 0 a 100 estritamente coerente com o statusKey escolhido.",
		"Retorne de 2 a 4 pontos fortes (strengths), de 2 a 4 pontos fracos/atencao (weaknesses) e de 3 a 5 dicas praticas acionaveis (tips).",
		"O campo overview deve ter 2 a 3 frases objetivas resumindo o momento atual do atleta com base nos numeros reais.",
		"Cite nomes de exercicios, grupos musculares, variacoes de volume, frequencia ou datas reais presentes no JSON do usuario sempre que possivel.",
		"",
		buildProgressAnalysisKnowledgePrompt(knowledge),
	}, "\n")
}

func buildProgressAnalysisResponseFormat() progressAnalysisOpenAIResponseFormat {
	return progressAnalysisOpenAIResponseFormat{
		Type: "json_schema",
		JSONSchema: progressAnalysisOpenAIJSONSchema{
			Name:   "progress_analysis_report",
			Strict: true,
			Schema: map[string]any{
				"type":                 "object",
				"additionalProperties": false,
				"required":             []string{"score", "statusKey", "overview", "strengths", "weaknesses", "tips"},
				"properties": map[string]any{
					"score": map[string]any{
						"type":        "integer",
						"minimum":     0,
						"maximum":     100,
						"description": "Nota geral de progresso de 0 a 100.",
					},
					"statusKey": map[string]any{
						"type":        "string",
						"enum":        []string{"peak", "progress", "steady", "plateau", "regression"},
						"description": "Classificacao canonica do momento do treino coerente com o score.",
					},
					"overview": map[string]any{
						"type":        "string",
						"description": "Resumo geral objetivo (2 a 3 frases) do progresso no periodo.",
					},
					"strengths": map[string]any{
						"type":        "array",
						"minItems":    1,
						"maxItems":    5,
						"items":       map[string]any{"type": "string"},
						"description": "Pontos fortes observados nos dados reais.",
					},
					"weaknesses": map[string]any{
						"type":        "array",
						"minItems":    1,
						"maxItems":    5,
						"items":       map[string]any{"type": "string"},
						"description": "Pontos fracos ou pontos de atencao observados nos dados reais.",
					},
					"tips": map[string]any{
						"type":        "array",
						"minItems":    1,
						"maxItems":    6,
						"items":       map[string]any{"type": "string"},
						"description": "Dicas praticas e acionaveis para melhorar nos proximos treinos.",
					},
				},
			},
		},
	}
}

func sanitizeProgressAnalysisAIResult(result progressAnalysisAIResult) progressAnalysisAIResult {
	if result.Score < 0 {
		result.Score = 0
	}
	if result.Score > 100 {
		result.Score = 100
	}

	result.StatusKey = alignStatusKeyWithScore(result.Score, result.StatusKey)
	result.Overview = strings.TrimSpace(result.Overview)
	result.Strengths = trimNonEmptyStrings(result.Strengths)
	result.Weaknesses = trimNonEmptyStrings(result.Weaknesses)
	result.Tips = trimNonEmptyStrings(result.Tips)

	return result
}

func alignStatusKeyWithScore(score int, rawStatus string) string {
	normalized := strings.ToLower(strings.TrimSpace(rawStatus))
	if models.IsValidProgressAnalysisStatusKey(normalized) {
		switch models.ProgressAnalysisStatusKey(normalized) {
		case models.ProgressStatusPeak:
			if score >= 85 {
				return normalized
			}
		case models.ProgressStatusProgress:
			if score >= 68 && score <= 84 {
				return normalized
			}
		case models.ProgressStatusSteady:
			if score >= 50 && score <= 67 {
				return normalized
			}
		case models.ProgressStatusPlateau:
			if score >= 35 && score <= 49 {
				return normalized
			}
		case models.ProgressStatusRegression:
			if score <= 34 {
				return normalized
			}
		}
	}

	switch {
	case score >= 85:
		return string(models.ProgressStatusPeak)
	case score >= 68:
		return string(models.ProgressStatusProgress)
	case score >= 50:
		return string(models.ProgressStatusSteady)
	case score >= 35:
		return string(models.ProgressStatusPlateau)
	default:
		return string(models.ProgressStatusRegression)
	}
}

func trimNonEmptyStrings(items []string) []string {
	cleaned := make([]string, 0, len(items))
	for _, item := range items {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			cleaned = append(cleaned, trimmed)
		}
	}
	return cleaned
}

func normalizeProgressAnalysisLocale(rawLocale string) string {
	switch strings.TrimSpace(rawLocale) {
	case "en-US", "en":
		return "en-US"
	case "es-ES", "es":
		return "es-ES"
	default:
		return "pt-BR"
	}
}

func mapProgressAnalysisContextError(err error) error {
	if err == nil {
		return nil
	}
	if errors.Is(err, context.Canceled) || errors.Is(err, context.DeadlineExceeded) {
		return errors.New("a solicitacao foi cancelada antes de concluir a analise")
	}
	return nil
}
