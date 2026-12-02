const screenshotIntervalMs = 3500
const themeStorageKey = 'fitcha_landing_theme'
const latestApkUrl =
    'https://github.com/PedroVidalDev/fitcha/releases/latest/download/fitcha.apk'

function startScreenshotCarousel() {
    const screenshots = Array.from(document.querySelectorAll('.app-screenshot'))
    const tabs = Array.from(document.querySelectorAll('.screenshot-tab'))
    if (screenshots.length <= 1) return

    let activeIndex = Math.max(
        0,
        screenshots.findIndex((image) => image.classList.contains('is-active')),
    )
    let timerId = null

    const setActive = (nextIndex) => {
        screenshots[activeIndex]?.classList.remove('is-active')
        tabs[activeIndex]?.classList.remove('is-active')
        tabs[activeIndex]?.setAttribute('aria-selected', 'false')

        activeIndex = (nextIndex + screenshots.length) % screenshots.length

        screenshots[activeIndex]?.classList.add('is-active')
        tabs[activeIndex]?.classList.add('is-active')
        tabs[activeIndex]?.setAttribute('aria-selected', 'true')
    }

    const restartTimer = () => {
        if (timerId !== null) window.clearInterval(timerId)
        timerId = window.setInterval(() => {
            setActive(activeIndex + 1)
        }, screenshotIntervalMs)
    }

    tabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            const target = Number(tab.dataset.slideTo)
            if (Number.isNaN(target)) return
            setActive(target)
            restartTimer()
        })
    })

    setActive(activeIndex)
    restartTimer()
}

function hydrateDownloadLinks() {
    const downloadLinks = Array.from(
        document.querySelectorAll('.js-download-link'),
    )
    if (downloadLinks.length === 0) return

    downloadLinks.forEach((link) => {
        link.href = latestApkUrl
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
    })
}

function initThemeToggle() {
    const toggle = document.querySelector('[data-theme-toggle]')
    const icon = document.querySelector('[data-theme-icon]')
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    if (!toggle) return

    const syncUi = (mode) => {
        if (icon) icon.textContent = mode === 'dark' ? '☀️' : '🌙'
        if (themeMeta) {
            themeMeta.setAttribute(
                'content',
                mode === 'dark' ? '#0E1014' : '#F7F8FA',
            )
        }
    }

    const currentMode =
        document.documentElement.getAttribute('data-theme') === 'dark'
            ? 'dark'
            : 'light'
    syncUi(currentMode)

    toggle.addEventListener('click', () => {
        const nextMode =
            document.documentElement.getAttribute('data-theme') === 'dark'
                ? 'light'
                : 'dark'
        document.documentElement.setAttribute('data-theme', nextMode)
        try {
            localStorage.setItem(themeStorageKey, nextMode)
        } catch {}
        syncUi(nextMode)
    })
}

document.addEventListener('DOMContentLoaded', () => {
    startScreenshotCarousel()
    hydrateDownloadLinks()
    initThemeToggle()
})
