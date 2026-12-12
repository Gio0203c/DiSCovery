/**
 * Utility per la generazione di collegamenti esterni a ricette e video-tutorial
 * a partire dal nome di un piatto servito in mensa.
 */

/** Rimuove marcatori tecnici da mensa (* surgelato, BIO) per migliorare i risultati di ricerca. */
export function cleanDishNameForRecipe(dishName: string): string {
  return dishName
    .replace(/\*/g, '')
    .replace(/\bBIO\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Restituisce l'URL di ricerca Google per la ricetta del piatto indicato. */
export function buildGoogleRecipeUrl(dishName: string): string {
  const cleaned = cleanDishNameForRecipe(dishName);
  const query = encodeURIComponent(`ricetta ${cleaned}`);
  return `https://www.google.com/search?q=${query}`;
}

/** Restituisce l'URL di ricerca YouTube per una video-ricetta del piatto indicato. */
export function buildYouTubeRecipeUrl(dishName: string): string {
  const cleaned = cleanDishNameForRecipe(dishName);
  const query = encodeURIComponent(`ricetta ${cleaned}`);
  return `https://www.youtube.com/results?search_query=${query}`;
}
