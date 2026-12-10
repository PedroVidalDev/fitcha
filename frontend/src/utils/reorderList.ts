export type DragAxisLayout = {
    start: number
    size: number
}

export function buildAxisLayouts(
    ids: string[],
    sizesById: Record<string, number>,
    fallbackSize: number,
    gap: number,
): DragAxisLayout[] {
    let cursor = 0
    return ids.map((id) => {
        const measured = sizesById[id]
        const size =
            typeof measured === 'number' && measured > 0
                ? measured
                : fallbackSize
        const layout = { start: cursor, size }
        cursor += size + gap
        return layout
    })
}

export function computeEdgeAutoScrollStep(
    viewportPosition: number,
    viewportSize: number,
    currentScrollOffset: number,
    contentSize: number,
    edgeZone = 56,
    maxSpeed = 10,
): number {
    if (viewportSize <= 0 || contentSize <= viewportSize) return 0

    const maxScroll = Math.max(0, contentSize - viewportSize)

    if (viewportPosition < edgeZone && currentScrollOffset > 0) {
        const ratio = Math.min(
            1,
            Math.max(0.25, (edgeZone - viewportPosition) / edgeZone),
        )
        return -Math.min(currentScrollOffset, ratio * maxSpeed)
    }

    if (
        viewportPosition > viewportSize - edgeZone &&
        currentScrollOffset < maxScroll
    ) {
        const ratio = Math.min(
            1,
            Math.max(
                0.25,
                (viewportPosition - (viewportSize - edgeZone)) / edgeZone,
            ),
        )
        return Math.min(maxScroll - currentScrollOffset, ratio * maxSpeed)
    }

    return 0
}

export function reorderList<T>(
    items: T[],
    fromIndex: number,
    toIndex: number,
): T[] {
    if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= items.length ||
        toIndex >= items.length
    ) {
        return items
    }

    const next = [...items]
    const [moved] = next.splice(fromIndex, 1)
    next.splice(toIndex, 0, moved)
    return next
}

export function computeDragTargetIndex(
    dragCenter: number,
    layouts: Array<DragAxisLayout | undefined>,
    fromIndex: number,
): number {
    const origin = layouts[fromIndex]
    if (!origin) return fromIndex

    const originCenter = origin.start + origin.size / 2
    let targetIndex = fromIndex

    if (dragCenter > originCenter) {
        for (let i = fromIndex + 1; i < layouts.length; i += 1) {
            const candidate = layouts[i]
            if (!candidate) continue
            if (dragCenter > candidate.start + candidate.size / 2) {
                targetIndex = i
            } else {
                break
            }
        }
    } else if (dragCenter < originCenter) {
        for (let i = fromIndex - 1; i >= 0; i -= 1) {
            const candidate = layouts[i]
            if (!candidate) continue
            if (dragCenter < candidate.start + candidate.size / 2) {
                targetIndex = i
            } else {
                break
            }
        }
    }

    return targetIndex
}

export function computeSiblingShift(
    itemIndex: number,
    fromIndex: number,
    hoverIndex: number,
    draggedSize: number,
    gap: number,
): number {
    if (itemIndex === fromIndex) return 0

    const step = draggedSize + gap
    if (fromIndex < hoverIndex) {
        if (itemIndex > fromIndex && itemIndex <= hoverIndex) {
            return -step
        }
    } else if (fromIndex > hoverIndex) {
        if (itemIndex >= hoverIndex && itemIndex < fromIndex) {
            return step
        }
    }

    return 0
}
