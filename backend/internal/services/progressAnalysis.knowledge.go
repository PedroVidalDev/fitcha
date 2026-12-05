package services

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"strings"
)

//go:embed progressanalysis_knowledge/book_principles.json
var progressAnalysisBookPrinciplesJSON []byte

//go:embed progressanalysis_knowledge/status_rubric.json
var progressAnalysisStatusRubricJSON []byte

type progressAnalysisKnowledge struct {
	Sources          []progressAnalysisBookSource
	Principles       []progressAnalysisBookPrinciple
	StatusBands      []progressAnalysisStatusBand
	ScoringWeights   []string
	OutputGuidelines []string
}

type progressAnalysisBookPrinciplesFile struct {
	Version    int                             `json:"version"`
	Sources    []progressAnalysisBookSource    `json:"sources"`
	Principles []progressAnalysisBookPrinciple `json:"principles"`
}

type progressAnalysisStatusRubricFile struct {
	Version          int                          `json:"version"`
	StatusBands      []progressAnalysisStatusBand `json:"status_bands"`
	ScoringWeights   []string                     `json:"scoring_weights"`
	OutputGuidelines []string                     `json:"output_guidelines"`
}

type progressAnalysisBookSource struct {
	Key     string `json:"key"`
	Title   string `json:"title"`
	Authors string `json:"authors"`
	Focus   string `json:"focus"`
}

type progressAnalysisBookPrinciple struct {
	Key               string   `json:"key"`
	Title             string   `json:"title"`
	Summary           string   `json:"summary"`
	EvaluationSignals []string `json:"evaluation_signals"`
	CoachingActions   []string `json:"coaching_actions"`
	SourceRefs        []string `json:"source_refs"`
}

type progressAnalysisStatusBand struct {
	Key      string `json:"key"`
	ScoreMin int    `json:"score_min"`
	ScoreMax int    `json:"score_max"`
	Criteria string `json:"criteria"`
}

func mustLoadProgressAnalysisKnowledge() progressAnalysisKnowledge {
	var principlesFile progressAnalysisBookPrinciplesFile
	if err := json.Unmarshal(progressAnalysisBookPrinciplesJSON, &principlesFile); err != nil {
		panic(fmt.Sprintf("nao foi possivel carregar book_principles.json: %v", err))
	}

	var rubricFile progressAnalysisStatusRubricFile
	if err := json.Unmarshal(progressAnalysisStatusRubricJSON, &rubricFile); err != nil {
		panic(fmt.Sprintf("nao foi possivel carregar status_rubric.json: %v", err))
	}

	return progressAnalysisKnowledge{
		Sources:          principlesFile.Sources,
		Principles:       principlesFile.Principles,
		StatusBands:      rubricFile.StatusBands,
		ScoringWeights:   rubricFile.ScoringWeights,
		OutputGuidelines: rubricFile.OutputGuidelines,
	}
}

func buildProgressAnalysisKnowledgePrompt(knowledge progressAnalysisKnowledge) string {
	lines := []string{
		"Base cientifica de referencia para analise de progresso em musculacao:",
		"",
		"Fontes bibliograficas consolidadas:",
	}

	for _, source := range knowledge.Sources {
		lines = append(lines, fmt.Sprintf("- %s (%s): %s", source.Title, source.Authors, source.Focus))
	}

	lines = append(lines, "", "Principios de avaliacao e diagnostico:")
	for _, principle := range knowledge.Principles {
		lines = append(lines, fmt.Sprintf("- %s: %s", principle.Title, principle.Summary))
		for _, signal := range principle.EvaluationSignals {
			lines = append(lines, fmt.Sprintf("  - Sinal: %s", signal))
		}
		for _, action := range principle.CoachingActions {
			lines = append(lines, fmt.Sprintf("  - Acao recomendada: %s", action))
		}
	}

	lines = append(lines, "", "Pesos para composicao da nota (0 a 100):")
	for _, weight := range knowledge.ScoringWeights {
		lines = append(lines, fmt.Sprintf("- %s", weight))
	}

	lines = append(lines, "", "Faixas oficiais de classificacao (statusKey deve corresponder a nota):")
	for _, band := range knowledge.StatusBands {
		lines = append(lines, fmt.Sprintf("- %s (%d-%d): %s", band.Key, band.ScoreMin, band.ScoreMax, band.Criteria))
	}

	lines = append(lines, "", "Diretrizes de redacao:")
	for _, guideline := range knowledge.OutputGuidelines {
		lines = append(lines, fmt.Sprintf("- %s", guideline))
	}

	return strings.Join(lines, "\n")
}
