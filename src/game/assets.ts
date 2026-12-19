import versions from 'virtual:asset-versions'

/** A public/ file's address with its content fingerprint, so browsers never show an old copy. */
export const asset = (path: string) => {
  const v = (versions as Record<string, string>)[path]
  return v ? `${path}?v=${v}` : path
}
