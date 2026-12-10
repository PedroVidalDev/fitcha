package routes

import (
	"context"
	"fitcha/internal/controllers"
	"fitcha/internal/jobs"
	"fitcha/internal/repositories"
	"fitcha/internal/services"
	"fitcha/pkg/auth"
	"fitcha/pkg/mercadopago"
	"fitcha/pkg/queue"
	"fitcha/pkg/realtime"
	"log"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

func SetupRoutes(r *gin.Engine, db *gorm.DB) {
	queueClient := queue.NewClientFromEnv()
	emailJobs := jobs.NewEmailJobs(queueClient)

	appReleaseRepo := repositories.NewAppReleaseRepository(db)
	appReleaseService := services.NewAppReleaseService(appReleaseRepo)
	appReleaseController := controllers.NewAppReleaseController(
		appReleaseService,
		os.Getenv("APP_UPDATE_TOKEN"),
	)

	authRepo := repositories.NewUserRepository(db)
	verificationTokenRepo := repositories.NewEmailVerificationTokenRepository(db)
	passwordResetTokenRepo := repositories.NewPasswordResetTokenRepository(db)
	authService := services.NewAuthService(
		authRepo,
		verificationTokenRepo,
		passwordResetTokenRepo,
		emailJobs,
	)
	userAvatarStorage, err := services.NewUserAvatarStorage(os.Getenv("USER_AVATAR_DIR"))
	if err != nil {
		panic(err)
	}
	authController := controllers.NewAuthController(authService, userAvatarStorage)

	paymentRepo := repositories.NewPaymentRepository(db)
	machineRepo := repositories.NewMachineRepository(db)
	userMachineRepo := repositories.NewUserMachineRepository(db)
	workoutRepo := repositories.NewWorkoutRepository(db)
	workoutFolderRepo := repositories.NewWorkoutFolderRepository(db)
	historyRepo := repositories.NewHistoryRepository(db)
	friendRepo := repositories.NewFriendRepository(db)
	progressAnalysisRepo := repositories.NewProgressAnalysisRepository(db)

	aiWorkoutService := services.NewAIWorkoutService(db, authRepo, machineRepo)
	aiWorkoutController := controllers.NewAIWorkoutController(aiWorkoutService)

	progressAnalysisService := services.NewProgressAnalysisService(
		db,
		progressAnalysisRepo,
		authRepo,
		historyRepo,
		userMachineRepo,
	)
	progressAnalysisController := controllers.NewProgressAnalysisController(progressAnalysisService)

	mpClient, mpErr := mercadopago.NewClientFromEnv()

	creditService := services.NewCreditService(db, paymentRepo, authRepo, mpClient, mpErr, emailJobs)
	creditController := controllers.NewCreditController(creditService)
	machineService := services.NewMachineService(userMachineRepo, machineRepo)
	machinePhotoStorage, err := services.NewMachinePhotoStorage(os.Getenv("MACHINE_PHOTO_DIR"))
	if err != nil {
		panic(err)
	}
	machineController := controllers.NewMachineController(machineService, machinePhotoStorage)
	workoutService := services.NewWorkoutService(db, workoutRepo)
	workoutController := controllers.NewWorkoutController(workoutService)
	workoutFolderService := services.NewWorkoutFolderService(db, workoutFolderRepo)
	workoutFolderController := controllers.NewWorkoutFolderController(workoutFolderService)
	historyService := services.NewHistoryService(db, historyRepo)
	historyController := controllers.NewHistoryController(historyService)
	friendService := services.NewFriendService(db, friendRepo, authRepo, userMachineRepo, historyRepo, workoutRepo, workoutFolderRepo)
	friendController := controllers.NewFriendController(friendService)

	realtimeHub := realtime.NewHub()
	redisClient := queue.NewRedisClientFromEnv()
	var partyLiveStore repositories.IPartyLiveStore
	var wsTicketStore realtime.ITicketStore
	var googleAuthStore auth.IGoogleAuthStore
	if queue.IsRedisAvailable(redisClient) {
		partyLiveStore = repositories.NewRedisPartyLiveStore(redisClient)
		wsTicketStore = realtime.NewRedisTicketStore(redisClient)
		googleAuthStore = auth.NewRedisGoogleAuthStore(redisClient)
	} else {
		log.Printf("Aviso: Redis indisponivel para Workout Party/Google Auth; usando armazenamento em memoria")
		partyLiveStore = repositories.NewMemoryPartyLiveStore()
		wsTicketStore = realtime.NewMemoryTicketStore()
		googleAuthStore = auth.NewMemoryGoogleAuthStore()
	}

	googleOAuthClient := auth.NewGoogleOAuthClient(auth.LoadGoogleOAuthConfigFromEnv())
	authService.ConfigureGoogleAuth(googleOAuthClient, googleAuthStore)

	partyRepo := repositories.NewPartyRepository(db)
	partyService := services.NewPartyService(
		db,
		partyRepo,
		partyLiveStore,
		friendRepo,
		authRepo,
		workoutRepo,
		userMachineRepo,
		historyRepo,
		historyService,
		realtimeHub,
	)
	partyController := controllers.NewPartyController(partyService, wsTicketStore)
	partyWSController := controllers.NewPartyWSController(partyService, realtimeHub, wsTicketStore)

	go func() {
		ticker := time.NewTicker(5 * time.Minute)
		defer ticker.Stop()
		for range ticker.C {
			_, _ = partyService.ExpireStaleParties(context.Background())
		}
	}()

	RegisterAuthRoutes(r, authController)
	RegisterAppReleaseRoutes(r, appReleaseController)
	RegisterCreditRoutes(r, creditController)
	RegisterAIWorkoutRoutes(r, aiWorkoutController)
	RegisterProgressAnalysisRoutes(r, progressAnalysisController)
	RegisterMachineRoutes(r, machineController)
	RegisterWorkoutRoutes(r, workoutController)
	RegisterWorkoutFolderRoutes(r, workoutFolderController)
	RegisterHistoryRoutes(r, historyController)
	RegisterFriendRoutes(r, friendController)
	RegisterPartyRoutes(r, partyController, partyWSController)
	uploads := r.Group("/uploads/machines")
	uploads.Use(func(ctx *gin.Context) {
		ctx.Header("Cache-Control", "public, max-age=31536000, immutable")
		ctx.Next()
	})
	uploads.Static("/", machinePhotoStorage.RootDir())

	avatarUploads := r.Group("/uploads/avatars")
	avatarUploads.Use(func(ctx *gin.Context) {
		ctx.Header("Cache-Control", "public, max-age=31536000, immutable")
		ctx.Next()
	})
	avatarUploads.Static("/", userAvatarStorage.RootDir())

	r.GET("/health", func(c *gin.Context) {
		c.JSON(200, gin.H{
			"status": "ok",
		})
	})
}
