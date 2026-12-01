export function resolveMachineImages(
    photo?: string,
    images?: string[],
): string[] {
    const result: string[] = []
    const seen = new Set<string>()

    const append = (value?: string) => {
        const trimmed = value?.trim()
        if (!trimmed || seen.has(trimmed)) return
        seen.add(trimmed)
        result.push(trimmed)
    }

    append(photo)
    if (Array.isArray(images)) {
        for (const image of images) {
            append(image)
        }
    }

    return result
}
