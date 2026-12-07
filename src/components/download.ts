// Stažení prezentace k obhajobě – v náhledu Claude přes capability „downloads“, jinde běžný odkaz
import pptxUrl from '../assets/Realizace_frontendu_obhajoba.pptx?url'

export const PRESENTATION_NAME = 'Realizace_frontendu_obhajoba.pptx'

type Downloads = { save: (r: { filename: string; data: Blob }) => Promise<unknown> }
type ClaudeHost = { use: (name: string) => Promise<Downloads | null> }

async function toBlob(url: string): Promise<Blob> {
  if (url.startsWith('data:')) {
    // jednosouborová verze má prezentaci vloženou jako data URL
    const base64 = url.slice(url.indexOf(',') + 1)
    const bin = atob(base64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    return new Blob([bytes])
  }
  return (await fetch(url)).blob()
}

/** Vrací chybovou hlášku, nebo null při úspěchu */
export async function downloadPresentation(): Promise<string | null> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (host?.use) {
    const downloads = await host.use('downloads')
    if (downloads) {
      try {
        await downloads.save({ filename: PRESENTATION_NAME, data: await toBlob(pptxUrl) })
        return null
      } catch (e) {
        const code = (e as { code?: string }).code
        return code === 'declined' ? 'Stažení bylo zrušeno.' : 'Prezentaci se nepodařilo stáhnout.'
      }
    }
  }
  const a = document.createElement('a')
  a.href = pptxUrl
  a.download = PRESENTATION_NAME
  document.body.appendChild(a)
  a.click()
  a.remove()
  return null
}
