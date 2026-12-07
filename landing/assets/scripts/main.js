const screenshotIntervalMs = 3800
const themeStorageKey = 'fitcha_landing_theme'
const latestApkUrl =
    'https://github.com/PedroVidalDev/fitcha/releases/latest/download/fitcha.apk'
const scoreRingCircumference = 2 * Math.PI * 46

const analysisPresets = {
    progress: {
        score: 86,
        status: 'PROGRESSO',
        statusTone: 'accent',
        overview:
            'Progressão consistente de volume e cargas nas últimas 4 semanas, com boa regularidade de frequência.',
        days: '32',
        daysSub: '18d recentes vs 14d antes',
        volume: '84.2 t',
        volumeDelta: '+18% vs 30d anteriores',
        records: '7',
        exercises: '14 exercícios avaliados',
        strength:
            'Sobrecarga progressiva bem aplicada em peito e costas com aumento real de volume útil.',
        weakness:
            'Volume de posteriores de coxa ficou abaixo da média semanal do restante da ficha.',
        tip: 'Adicione 1 série de trabalho em posteriores e mantenha descanso mínimo de 90s nas cargas mais altas.',
    },
    peak: {
        score: 94,
        status: 'AUGE',
        statusTone: 'success',
        overview:
            'Excelente constância nos últimos 60 dias, com recordes consecutivos e equilíbrio sólido entre grupos musculares.',
        days: '38',
        daysSub: '20d recentes vs 18d antes',
        volume: '102.6 t',
        volumeDelta: '+24% vs 30d anteriores',
        records: '11',
        exercises: '16 exercícios avaliados',
        strength:
            'Frequência impecável e progressão limpa de carga sem queda no total de repetições por série.',
        weakness:
            'Sequência intensa de semanas seguidas aumenta risco de fadiga acumulada nos compostos.',
        tip: 'Programe uma semana de deload leve nas próximas 2 semanas para consolidar os ganhos.',
    },
    plateau: {
        score: 62,
        status: 'ESTAGNAÇÃO',
        statusTone: 'accent',
        overview:
            'Frequência mantida, mas o volume e as cargas permaneceram praticamente estáveis nos últimos 30 dias.',
        days: '24',
        daysSub: '12d recentes vs 12d antes',
        volume: '51.4 t',
        volumeDelta: '+1% vs 30d anteriores',
        records: '1',
        exercises: '11 exercícios avaliados',
        strength:
            'Boa aderência semanal: você manteve a rotina ativa mesmo sem aumentar as cargas.',
        weakness:
            'Cargas repetidas por várias sessões consecutivas sem aumento de repetições ou séries.',
        tip: 'Aplique progressão dupla (subir 1–2 reps antes de aumentar peso) e revise o descanso entre séries pesadas.',
    },
}

const wizardPresets = {
    hypertrophy: {
        split: 'ABCAB (5x)',
        intensity: 'Moderado • 60 min',
        days: 'Seg, Ter, Qua, Qui, Sex',
        note: 'Priorizar máquinas',
        dayTitle: 'Treino A — Peito & Tríceps',
        count: '6 máquinas',
        exercises: [
            { name: '1. Chest press na máquina', category: 'Peito', key: 'peito' },
            {
                name: '2. Supino inclinado com halteres',
                category: 'Peito',
                key: 'peito',
            },
            { name: '3. Crucifixo na máquina', category: 'Peito', key: 'peito' },
            {
                name: '4. Tríceps corda na polia',
                category: 'Tríceps',
                key: 'triceps',
            },
        ],
    },
    strength: {
        split: 'Upper / Lower (4x)',
        intensity: 'Intenso • 75 min',
        days: 'Seg, Ter, Qui, Sex',
        note: 'Foco em carga máxima',
        dayTitle: 'Upper A — Força',
        count: '5 máquinas',
        exercises: [
            { name: '1. Supino reto com barra', category: 'Peito', key: 'peito' },
            { name: '2. Remada curvada', category: 'Costas', key: 'costas' },
            {
                name: '3. Desenvolvimento militar',
                category: 'Ombros',
                key: 'ombros',
            },
            { name: '4. Barra fixa pronada', category: 'Costas', key: 'costas' },
        ],
    },
    weightLoss: {
        split: 'Fullbody + Cardio (4x)',
        intensity: 'Moderado • 50 min',
        days: 'Seg, Qua, Sex, Sáb',
        note: 'Alto gasto calórico',
        dayTitle: 'Fullbody A — Dinâmico',
        count: '6 máquinas',
        exercises: [
            { name: '1. Leg press 45°', category: 'Pernas', key: 'pernas' },
            { name: '2. Puxada alta aberta', category: 'Costas', key: 'costas' },
            { name: '3. Chest press na máquina', category: 'Peito', key: 'peito' },
            {
                name: '4. Esteira inclinada (20 min)',
                category: 'Cardio',
                key: 'cardio',
            },
        ],
    },
}

const partyMembers = {
    you: {
        isMe: true,
        position: 'Exercício 4 de 6',
        exercise: 'Supino inclinado com barra',
        category: 'Peito',
        categoryKey: 'peito',
        sets: [
            { set: '1', prev: '55×10', kg: '60', reps: '10', done: true },
            { set: '2', prev: '60×10', kg: '65', reps: '10', done: true },
            { set: '3', prev: '60×8', kg: '65', reps: '8', done: false },
        ],
    },
    lucas: {
        isMe: false,
        avatarInitial: 'L',
        avatarClass: 'avatar--blue',
        viewerTitle: 'Vendo treino de Lucas',
        viewerStats: '5.490 kg • 14 séries confirmadas',
        position: '5 / 6',
        exercise: 'Crucifixo na máquina',
        category: 'Peito',
        categoryKey: 'peito',
        sets: [
            { label: 'Série 1', value: '55kg × 12 reps', done: true },
            { label: 'Série 2', value: '60kg × 12 reps', done: true },
            { label: 'Série 3', value: 'Aguardando', done: false },
        ],
    },
    marina: {
        isMe: false,
        avatarInitial: 'M',
        avatarClass: 'avatar--green',
        viewerTitle: 'Vendo treino de Marina',
        viewerStats: '4.310 kg • 18 séries confirmadas',
        position: '6 / 6',
        exercise: 'Tríceps corda na polia',
        category: 'Tríceps',
        categoryKey: 'triceps',
        sets: [
            { label: 'Série 1', value: '25kg × 12 reps', done: true },
            { label: 'Série 2', value: '30kg × 12 reps', done: true },
            { label: 'Série 3', value: '30kg × 10 reps', done: true },
        ],
    },
}

function startScreenshotCarousel() {
    const screenshots = Array.from(document.querySelectorAll('.app-screenshot'))
    const tabs = Array.from(document.querySelectorAll('.screenshot-tab'))
    const mediaContainer = document.querySelector('.hero__media')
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

    const stopTimer = () => {
        if (timerId !== null) {
            window.clearInterval(timerId)
            timerId = null
        }
    }

    const restartTimer = () => {
        stopTimer()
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

    if (mediaContainer) {
        mediaContainer.addEventListener('mouseenter', stopTimer)
        mediaContainer.addEventListener('mouseleave', restartTimer)
    }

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
    const themeMeta = document.querySelector('meta[name="theme-color"]')
    if (!toggle) return

    const syncMeta = (mode) => {
        if (themeMeta) {
            themeMeta.setAttribute(
                'content',
                mode === 'light' ? '#F7F8FA' : '#0E1014',
            )
        }
    }

    const currentMode =
        document.documentElement.getAttribute('data-theme') === 'light'
            ? 'light'
            : 'dark'
    document.documentElement.setAttribute('data-theme', currentMode)
    syncMeta(currentMode)

    toggle.addEventListener('click', () => {
        const nextMode =
            document.documentElement.getAttribute('data-theme') === 'dark'
                ? 'light'
                : 'dark'
        document.documentElement.setAttribute('data-theme', nextMode)
        try {
            localStorage.setItem(themeStorageKey, nextMode)
        } catch {}
        syncMeta(nextMode)
    })
}

function initMobileMenu() {
    const toggle = document.querySelector('[data-menu-toggle]')
    const menu = document.getElementById('mobile-nav')
    if (!toggle || !menu) return

    const closeMenu = () => {
        toggle.setAttribute('aria-expanded', 'false')
        menu.hidden = true
    }

    toggle.addEventListener('click', () => {
        const isOpen = toggle.getAttribute('aria-expanded') === 'true'
        toggle.setAttribute('aria-expanded', String(!isOpen))
        menu.hidden = isOpen
    })

    menu.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', closeMenu)
    })

    window.addEventListener('resize', () => {
        if (window.innerWidth > 960) closeMenu()
    })
}

function initAnalysisPreview() {
    const buttons = Array.from(
        document.querySelectorAll('[data-analysis-preset]'),
    )
    if (buttons.length === 0) return

    const ring = document.querySelector('[data-analysis-ring]')
    const scoreEl = document.querySelector('[data-analysis-score]')
    const statusEl = document.querySelector('[data-analysis-status]')
    const overviewEl = document.querySelector('[data-analysis-overview]')
    const daysEl = document.querySelector('[data-analysis-days]')
    const daysSubEl = document.querySelector('[data-analysis-days-sub]')
    const volumeEl = document.querySelector('[data-analysis-volume]')
    const volumeDeltaEl = document.querySelector('[data-analysis-volume-delta]')
    const recordsEl = document.querySelector('[data-analysis-records]')
    const exercisesEl = document.querySelector('[data-analysis-exercises]')
    const strengthEl = document.querySelector('[data-analysis-strength]')
    const weaknessEl = document.querySelector('[data-analysis-weakness]')
    const tipEl = document.querySelector('[data-analysis-tip]')

    const renderPreset = (key) => {
        const preset = analysisPresets[key]
        if (!preset) return

        buttons.forEach((btn) => {
            const active = btn.dataset.analysisPreset === key
            btn.classList.toggle('is-active', active)
            btn.setAttribute('aria-selected', String(active))
        })

        if (ring) {
            const offset = scoreRingCircumference * (1 - preset.score / 100)
            ring.setAttribute('stroke-dashoffset', offset.toFixed(2))
            ring.classList.toggle('is-success', preset.statusTone === 'success')
        }
        if (scoreEl) scoreEl.textContent = String(preset.score)
        if (statusEl) {
            statusEl.textContent = preset.status
            statusEl.className = `status-pill status-pill--${preset.statusTone}`
        }
        if (overviewEl) overviewEl.textContent = preset.overview
        if (daysEl) daysEl.textContent = preset.days
        if (daysSubEl) daysSubEl.textContent = preset.daysSub
        if (volumeEl) volumeEl.textContent = preset.volume
        if (volumeDeltaEl) volumeDeltaEl.textContent = preset.volumeDelta
        if (recordsEl) recordsEl.textContent = preset.records
        if (exercisesEl) exercisesEl.textContent = preset.exercises
        if (strengthEl) strengthEl.textContent = preset.strength
        if (weaknessEl) weaknessEl.textContent = preset.weakness
        if (tipEl) tipEl.textContent = preset.tip
    }

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            renderPreset(button.dataset.analysisPreset)
        })
    })
}

function initWizardPreview() {
    const buttons = Array.from(document.querySelectorAll('[data-wizard-goal]'))
    if (buttons.length === 0) return

    const splitEl = document.querySelector('[data-wizard-split]')
    const intensityEl = document.querySelector('[data-wizard-intensity]')
    const daysEl = document.querySelector('[data-wizard-days]')
    const noteEl = document.querySelector('[data-wizard-note]')
    const dayTitleEl = document.querySelector('[data-wizard-day-title]')
    const countEl = document.querySelector('[data-wizard-count]')
    const listEl = document.querySelector('[data-wizard-exercises]')

    const renderGoal = (key) => {
        const preset = wizardPresets[key]
        if (!preset) return

        buttons.forEach((btn) => {
            const active = btn.dataset.wizardGoal === key
            btn.classList.toggle('is-active', active)
            btn.setAttribute('aria-selected', String(active))
        })

        if (splitEl) splitEl.textContent = preset.split
        if (intensityEl) intensityEl.textContent = preset.intensity
        if (daysEl) daysEl.textContent = preset.days
        if (noteEl) noteEl.textContent = preset.note
        if (dayTitleEl) dayTitleEl.textContent = preset.dayTitle
        if (countEl) countEl.textContent = preset.count

        if (listEl) {
            listEl.replaceChildren()
            preset.exercises.forEach((item) => {
                const li = document.createElement('li')
                const nameSpan = document.createElement('span')
                nameSpan.textContent = item.name
                const catEm = document.createElement('em')
                catEm.className = `cat-badge cat-badge--${item.key}`
                catEm.textContent = item.category
                li.append(nameSpan, catEm)
                listEl.appendChild(li)
            })
        }
    }

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            renderGoal(button.dataset.wizardGoal)
        })
    })
}

function initPartyPreview() {
    const buttons = Array.from(
        document.querySelectorAll('[data-party-member]'),
    )
    if (buttons.length === 0) return

    const spectatorEl = document.querySelector('[data-party-spectator]')
    const spectatorAvatarEl = document.querySelector(
        '[data-party-spectator-avatar]',
    )
    const backMeBtn = document.querySelector('[data-party-back-me]')
    const titleEl = document.querySelector('[data-party-viewer-title]')
    const statsEl = document.querySelector('[data-party-viewer-stats]')
    const positionEl = document.querySelector('[data-party-position]')
    const exerciseEl = document.querySelector('[data-party-exercise]')
    const categoryEl = document.querySelector('[data-party-category]')
    const setsEl = document.querySelector('[data-party-sets]')

    const renderMember = (key) => {
        const member = partyMembers[key]
        if (!member) return

        buttons.forEach((btn) => {
            const active = btn.dataset.partyMember === key
            btn.classList.toggle('is-active', active)
            btn.setAttribute('aria-selected', String(active))
        })

        if (spectatorEl) {
            spectatorEl.hidden = member.isMe
        }
        if (!member.isMe) {
            if (spectatorAvatarEl) {
                spectatorAvatarEl.textContent = member.avatarInitial
                spectatorAvatarEl.className = `avatar ${member.avatarClass}`
            }
            if (titleEl) titleEl.textContent = member.viewerTitle
            if (statsEl) statsEl.textContent = member.viewerStats
        }

        if (positionEl) positionEl.textContent = member.position
        if (exerciseEl) exerciseEl.textContent = member.exercise
        if (categoryEl) {
            categoryEl.textContent = member.category
            categoryEl.className = `cat-badge cat-badge--${member.categoryKey}`
        }

        if (setsEl) {
            setsEl.replaceChildren()

            if (member.isMe) {
                const head = document.createElement('div')
                head.className = 'sets-row sets-row--head'
                ;['SÉRIE', 'ANTERIOR', 'KG', 'REPS', '✓'].forEach((label) => {
                    const span = document.createElement('span')
                    span.textContent = label
                    head.appendChild(span)
                })
                setsEl.appendChild(head)

                member.sets.forEach((entry) => {
                    const row = document.createElement('div')
                    row.className = entry.done ? 'sets-row is-done' : 'sets-row'

                    const s1 = document.createElement('span')
                    s1.textContent = entry.set

                    const sPrev = document.createElement('span')
                    sPrev.className = 'set-prev'
                    sPrev.textContent = entry.prev

                    const sKg = document.createElement('span')
                    sKg.className = entry.done ? 'set-val' : 'set-input'
                    sKg.textContent = entry.kg

                    const sReps = document.createElement('span')
                    sReps.className = entry.done ? 'set-val' : 'set-input'
                    sReps.textContent = entry.reps

                    const sCheck = document.createElement('span')
                    sCheck.className = entry.done
                        ? 'set-check-box is-done'
                        : 'set-check-box'
                    sCheck.textContent = '✓'

                    row.append(s1, sPrev, sKg, sReps, sCheck)
                    setsEl.appendChild(row)
                })
            } else {
                member.sets.forEach((entry) => {
                    const row = document.createElement('div')
                    row.className = entry.done
                        ? 'friend-set-row is-done'
                        : 'friend-set-row'

                    const label = document.createElement('span')
                    label.className = 'friend-set-row__label'
                    label.textContent = entry.label

                    const right = document.createElement('div')
                    right.className = 'friend-set-row__right'

                    const val = document.createElement('span')
                    val.className = 'friend-set-row__value'
                    val.textContent = entry.value

                    const icon = document.createElement('span')
                    icon.className = entry.done
                        ? 'friend-set-row__icon is-done'
                        : 'friend-set-row__icon is-pending'
                    icon.textContent = entry.done ? '✓' : ''

                    right.append(val, icon)
                    row.append(label, right)
                    setsEl.appendChild(row)
                })
            }
        }
    }

    buttons.forEach((button) => {
        button.addEventListener('click', () => {
            renderMember(button.dataset.partyMember)
        })
    })

    if (backMeBtn) {
        backMeBtn.addEventListener('click', () => {
            renderMember('you')
        })
    }
}

document.addEventListener('DOMContentLoaded', () => {
    startScreenshotCarousel()
    hydrateDownloadLinks()
    initThemeToggle()
    initMobileMenu()
    initAnalysisPreview()
    initWizardPreview()
    initPartyPreview()
})
