package controllers

import (
	"errors"
	dtos "fitcha/internal/dtos/user"
	"fitcha/internal/middlewares"
	"fitcha/internal/services"
	"html/template"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type AuthController struct {
	service       *services.AuthService
	avatarStorage *services.UserAvatarStorage
}

func authErrorResponse(err error) (int, gin.H) {
	if authErr, ok := services.AsAuthError(err); ok {
		status := http.StatusBadRequest

		switch authErr.Code {
		case services.AuthErrorInvalidCredentials, services.AuthErrorInvalidGoogleTicket:
			status = http.StatusUnauthorized
		case services.AuthErrorEmailAlreadyExists:
			status = http.StatusConflict
		case services.AuthErrorEmailNotVerified, services.AuthErrorGoogleAccountOnly, services.AuthErrorGoogleEmailUnverified:
			status = http.StatusForbidden
		case services.AuthErrorUserNotFound:
			status = http.StatusNotFound
		case services.AuthErrorGoogleNotConfigured:
			status = http.StatusServiceUnavailable
		}

		return status, gin.H{
			"error": authErr.Message,
			"code":  authErr.Code,
		}
	}

	return http.StatusBadRequest, gin.H{"error": err.Error()}
}

func NewAuthController(s *services.AuthService, avatarStorage *services.UserAvatarStorage) *AuthController {
	return &AuthController{service: s, avatarStorage: avatarStorage}
}

func (c *AuthController) Register(ctx *gin.Context) {
	var input dtos.CreateUserType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	registerResponse, err := c.service.Register(input.Name, input.Email, input.Password)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusCreated, registerResponse)
}

func (c *AuthController) Login(ctx *gin.Context) {
	var input dtos.LoginType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	authResponse, err := c.service.Login(input.Email, input.Password)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, authResponse)
}

func (c *AuthController) GoogleStart(ctx *gin.Context) {
	redirectURI := ctx.Query("redirect_uri")
	authURL, err := c.service.StartGoogleAuth(ctx.Request.Context(), redirectURI)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.RecordError(ctx, status, err)
		renderVerificationHTML(ctx, status, "Login com Google indisponivel", payload["error"].(string))
		return
	}

	ctx.Redirect(http.StatusFound, authURL)
}

func (c *AuthController) GoogleCallback(ctx *gin.Context) {
	state := ctx.Query("state")
	if googleErr := strings.TrimSpace(ctx.Query("error")); googleErr != "" {
		if target := c.service.ResolveGoogleErrorRedirect(ctx.Request.Context(), state, googleErr); target != "" {
			ctx.Redirect(http.StatusFound, target)
			return
		}
		renderVerificationHTML(
			ctx,
			http.StatusBadRequest,
			"Login com Google cancelado",
			"Nao foi possivel concluir o login com Google. Voce pode fechar esta pagina e tentar novamente no app.",
		)
		return
	}

	redirectURL, err := c.service.CompleteGoogleAuthCallback(
		ctx.Request.Context(),
		ctx.Query("code"),
		state,
	)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.RecordError(ctx, status, err)
		renderVerificationHTML(ctx, status, "Falha no login com Google", payload["error"].(string))
		return
	}

	ctx.Redirect(http.StatusFound, redirectURL)
}

func (c *AuthController) GoogleExchange(ctx *gin.Context) {
	var input dtos.ExchangeGoogleTicketType
	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	authResponse, err := c.service.ExchangeGoogleTicket(ctx.Request.Context(), input.Ticket)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, authResponse)
}

func (c *AuthController) ResendVerificationEmail(ctx *gin.Context) {
	var input dtos.ResendVerificationEmailType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	if err := c.service.ResendVerificationEmail(input.Email); err != nil {
		middlewares.AbortWithErrorPayload(ctx, http.StatusServiceUnavailable, err, gin.H{
			"error": "nao foi possivel reenviar o e-mail de verificacao",
		})
		return
	}

	ctx.JSON(http.StatusAccepted, gin.H{
		"message": "se existir uma conta pendente para este e-mail, enviaremos um novo link de verificacao",
	})
}

func (c *AuthController) VerifyEmail(ctx *gin.Context) {
	err := c.service.VerifyEmail(ctx.Query("token"))
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.RecordError(ctx, status, err)
		renderVerificationHTML(ctx, status, "Falha na verificacao", payload["error"].(string))
		return
	}

	renderVerificationHTML(
		ctx,
		http.StatusOK,
		"E-mail verificado",
		"Sua conta foi verificada com sucesso. Agora você já pode voltar ao app e fazer login.",
	)
}

func (c *AuthController) RequestPasswordReset(ctx *gin.Context) {
	var input dtos.RequestPasswordResetType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	if err := c.service.RequestPasswordReset(input.Email); err != nil {
		middlewares.AbortWithErrorPayload(ctx, http.StatusServiceUnavailable, err, gin.H{
			"error": "nao foi possivel enviar o e-mail de redefinicao",
		})
		return
	}

	ctx.JSON(http.StatusAccepted, gin.H{
		"message": "se existir uma conta para este e-mail, enviaremos um link para redefinir sua senha",
	})
}

func (c *AuthController) ResetPassword(ctx *gin.Context) {
	var input dtos.ResetPasswordType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	if err := c.service.ResetPassword(input.Token, input.NewPassword); err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "senha redefinida com sucesso"})
}

func (c *AuthController) ResetPasswordPage(ctx *gin.Context) {
	token := strings.TrimSpace(ctx.Query("token"))
	if token == "" {
		renderVerificationHTML(
			ctx,
			http.StatusBadRequest,
			"Link invalido",
			"O link de redefinicao de senha esta incompleto ou expirado.",
		)
		return
	}

	renderResetPasswordHTML(ctx, token)
}

func (c *AuthController) Me(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	user, err := c.service.GetProfile(userID)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, user)
}

func (c *AuthController) UploadAvatar(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	if c.avatarStorage == nil {
		middlewares.AbortWithError(ctx, http.StatusServiceUnavailable, errors.New("armazenamento de fotos indisponivel"))
		return
	}

	currentUser, err := c.service.GetProfile(userID)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.Request.Body = http.MaxBytesReader(ctx.Writer, ctx.Request.Body, 6<<20)
	fileHeader, err := ctx.FormFile("photo")
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, errors.New("foto nao informada"))
		return
	}

	relativeURL, err := c.avatarStorage.Save(userID, fileHeader)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	avatarURL := buildPublicUploadURL(ctx, relativeURL)
	updatedUser, err := c.service.UpdateAvatar(userID, avatarURL)
	if err != nil {
		c.avatarStorage.DeleteByURL(userID, relativeURL)
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	c.avatarStorage.DeleteByURL(userID, currentUser.Avatar)
	ctx.JSON(http.StatusOK, updatedUser)
}

func (c *AuthController) DeleteAvatar(ctx *gin.Context) {
	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	currentUser, err := c.service.GetProfile(userID)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	updatedUser, err := c.service.UpdateAvatar(userID, "")
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	if c.avatarStorage != nil {
		c.avatarStorage.DeleteByURL(userID, currentUser.Avatar)
	}
	ctx.JSON(http.StatusOK, updatedUser)
}

func (c *AuthController) ChangePassword(ctx *gin.Context) {
	var input dtos.ChangePasswordType

	if err := ctx.ShouldBindJSON(&input); err != nil {
		middlewares.AbortWithError(ctx, http.StatusBadRequest, err)
		return
	}

	userID, err := getAuthenticatedUserID(ctx)
	if err != nil {
		middlewares.AbortWithError(ctx, http.StatusUnauthorized, err)
		return
	}

	err = c.service.ChangePassword(userID, input.CurrentPassword, input.NewPassword)
	if err != nil {
		status, payload := authErrorResponse(err)
		middlewares.AbortWithErrorPayload(ctx, status, err, payload)
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "senha atualizada com sucesso"})
}

func renderVerificationHTML(ctx *gin.Context, status int, title, message string) {
	ctx.Header("Content-Type", "text/html; charset=utf-8")
	ctx.Status(status)
	_, _ = ctx.Writer.WriteString(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>` + template.HTMLEscapeString(title) + `</title>
  <style>
    body{margin:0;font-family:Arial,sans-serif;background:#f7f1ea;color:#1f130c;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
    .card{max-width:520px;background:#fff;border:1px solid #eadfd3;border-radius:20px;padding:32px;box-shadow:0 18px 40px rgba(31,19,12,.08)}
    h1{margin:0 0 12px;font-size:28px}
    p{margin:0;font-size:16px;line-height:1.6;color:#5f4a3d}
  </style>
</head>
<body>
  <main class="card">
    <h1>` + template.HTMLEscapeString(title) + `</h1>
    <p>` + template.HTMLEscapeString(message) + `</p>
  </main>
</body>
</html>`)
}

func renderResetPasswordHTML(ctx *gin.Context, token string) {
	escapedToken := template.JSEscapeString(token)

	ctx.Header("Content-Type", "text/html; charset=utf-8")
	ctx.Status(http.StatusOK)
	_, _ = ctx.Writer.WriteString(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Redefinir senha</title>
  <style>
    :root{color-scheme:light}
    *{box-sizing:border-box}
    body{margin:0;font-family:Arial,sans-serif;background:#f7f1ea;color:#1f130c;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
    .card{width:min(100%,520px);background:#fff;border:1px solid #eadfd3;border-radius:20px;padding:32px;box-shadow:0 18px 40px rgba(31,19,12,.08)}
    h1{margin:0 0 10px;font-size:28px}
    p{margin:0 0 18px;font-size:15px;line-height:1.6;color:#5f4a3d}
    label{display:block;font-size:12px;font-weight:700;color:#5f4a3d;text-transform:uppercase;letter-spacing:.08em;margin:18px 0 8px}
    input{width:100%;padding:15px 16px;border-radius:14px;border:1px solid #d8c5b6;background:#fcfaf7;color:#1f130c;font-size:16px}
    input:focus{outline:2px solid #c47d4f;outline-offset:1px}
    button{width:100%;margin-top:22px;padding:16px;border:0;border-radius:14px;background:linear-gradient(90deg,#c47d4f,#d89f70);color:#fff;font-size:16px;font-weight:800;cursor:pointer}
    button[disabled]{opacity:.7;cursor:wait}
    .hint{margin-top:10px;font-size:12px;color:#7a6557}
    .notice{display:none;margin-top:16px;padding:14px 16px;border-radius:14px;font-size:14px;line-height:1.5}
    .notice.error{background:#fce8e6;color:#8b2f2c;border:1px solid #efb6b2}
    .notice.success{background:#edf7ef;color:#275d32;border:1px solid #b8d9bf}
  </style>
</head>
<body>
  <main class="card">
    <h1>Redefinir senha</h1>
    <p>Escolha uma nova senha para sua conta. Depois disso, basta voltar ao app e fazer login normalmente.</p>
    <form id="reset-form">
      <label for="password">Nova senha</label>
      <input id="password" name="password" type="password" autocomplete="new-password" required minlength="6" />

      <label for="confirm-password">Confirmar nova senha</label>
      <input id="confirm-password" name="confirm-password" type="password" autocomplete="new-password" required minlength="6" />

      <button id="submit-button" type="submit">Salvar nova senha</button>
      <div class="hint">A senha precisa ter pelo menos 6 caracteres.</div>
    </form>

    <div id="error-box" class="notice error" role="alert"></div>
    <div id="success-box" class="notice success" role="status"></div>
  </main>

  <script>
    const token = "` + escapedToken + `";
    const form = document.getElementById("reset-form");
    const passwordInput = document.getElementById("password");
    const confirmInput = document.getElementById("confirm-password");
    const submitButton = document.getElementById("submit-button");
    const errorBox = document.getElementById("error-box");
    const successBox = document.getElementById("success-box");

    const hideMessages = () => {
      errorBox.style.display = "none";
      successBox.style.display = "none";
      errorBox.textContent = "";
      successBox.textContent = "";
    };

    const showError = (message) => {
      errorBox.textContent = message;
      errorBox.style.display = "block";
    };

    const showSuccess = (message) => {
      successBox.textContent = message;
      successBox.style.display = "block";
    };

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      hideMessages();

      const password = passwordInput.value.trim();
      const confirmPassword = confirmInput.value.trim();

      if (password.length < 6) {
        showError("A nova senha precisa ter pelo menos 6 caracteres.");
        return;
      }

      if (password !== confirmPassword) {
        showError("As senhas nao coincidem.");
        return;
      }

      submitButton.disabled = true;
      submitButton.textContent = "Salvando...";

      try {
        const response = await fetch("/password/reset", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            token,
            newPassword: password
          })
        });

        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(payload && payload.error ? payload.error : "Nao foi possivel redefinir sua senha.");
        }

        form.style.display = "none";
        showSuccess("Senha redefinida com sucesso. Agora voce ja pode voltar ao app e fazer login.");
      } catch (error) {
        showError(error instanceof Error ? error.message : "Nao foi possivel redefinir sua senha.");
      } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Salvar nova senha";
      }
    });
  </script>
</body>
</html>`)
}
