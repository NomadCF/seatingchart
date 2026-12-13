function exportChartSvgCore(options = readPrintOptionsFromModal()) {
  const pages = buildPrintVectorPages(options);
  const svg = buildPrintSvgDocument(options, pages);
  downloadText(`seating-chart-${new Date().toISOString().slice(0,10)}.svg`, svg, 'image/svg+xml');
  setLiveStatusMessage(`SVG exported with the selected print options across ${pages.length} page${pages.length === 1 ? '' : 's'}.${options.framing?.cropToContent ? ' The room chart was cropped to occupied content and enlarged to fill one page.' : ''}`);
}

function exportChartPdfCore(options = readPrintOptionsFromModal()) {
  const pages = buildPrintVectorPages(options, { forceFreeformFit: true });
  const pdf = buildPrintPdfDocument(options, pages);
  const blob = new Blob([pdf], { type: 'application/pdf' });
  triggerBlobDownload(`seating-chart-${new Date().toISOString().slice(0,10)}.pdf`, blob);
  setLiveStatusMessage(`PDF exported with the selected print options across ${pages.length} page${pages.length === 1 ? '' : 's'}. ${options.framing?.cropToContent ? 'The room chart was cropped to occupied content and enlarged to fill one page.' : 'Freeform room layouts are fit onto one chart page.'}`);
}


