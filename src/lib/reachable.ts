// Verificación previa al escaneo: ¿el sitio responde?
async function isReachable(url: URL): Promise<boolean> {
  try {
    await fetch(url.href, { method: 'HEAD', signal: AbortSignal.timeout(6000) });
    return true;
  } catch {
    return false;
  }
}

/** La URL escrita, o su variante con www si solo esa responde. null si ninguna. */
export async function findReachableUrl(url: URL): Promise<URL | null> {
  if (await isReachable(url)) return url;
  if (url.hostname.startsWith('www.')) return null;
  const withWww = new URL(url.href);
  withWww.hostname = `www.${url.hostname}`;
  return (await isReachable(withWww)) ? withWww : null;
}
