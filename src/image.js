const BASE = import.meta.env.BASE_URL

export function resolveImageSource(image) {
  if (!image) return ''
  if (/^(data:image\/|https?:\/\/|\/)/i.test(image)) return image
  return `${BASE}${image}`
}
