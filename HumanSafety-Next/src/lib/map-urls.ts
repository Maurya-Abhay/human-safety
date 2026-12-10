export function openStreetMapEmbedUrl(lat: number, lng: number) {
  const delta = 0.01;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta]
    .map((coordinate) => coordinate.toFixed(5))
    .join(",");
  const params = new URLSearchParams({
    bbox,
    layer: "mapnik",
    marker: `${lat},${lng}`,
  });
  return `https://www.openstreetmap.org/export/embed.html?${params.toString()}`;
}
