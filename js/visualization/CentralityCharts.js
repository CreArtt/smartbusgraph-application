const CHART_TOP_N = 10;

const METRICS = [
  {
    id: "degree",
    title: "Degree Centrality",
    subtitle: "Nombre de connexions directes",
    rankingKey: "degreeRanking",
    color: "#2563eb",
    topKey: "mostCentral",
  },
  {
    id: "betweenness",
    title: "Betweenness Centrality",
    subtitle: "Passage sur les plus courts chemins",
    rankingKey: "betweennessRanking",
    color: "#ea580c",
    topKey: "mostCritical",
  },
  {
    id: "closeness",
    title: "Closeness Centrality",
    subtitle: "Proximité moyenne au reste du réseau",
    rankingKey: "closenessRanking",
    color: "#7c3aed",
    topKey: "mostAccessible",
  },
];

export function renderCentralityCharts(container, analytics) {
  if (!analytics) {
    container.innerHTML = "";
    container.hidden = true;
    return;
  }

  container.hidden = false;
  container.innerHTML = METRICS.map((metric) => buildChartCard(analytics, metric)).join("");
}

function buildChartCard(analytics, metric) {
  const ranking = analytics[metric.rankingKey].slice(0, CHART_TOP_N);
  const top = analytics[metric.topKey];
  const maxScore = ranking[0]?.score || 1;

  const bars = ranking
    .map(({ station, score }) => {
      const width = Math.max(4, Math.round((score / maxScore) * 100));
      const isTop = station === top.station;

      return `
        <div class="centrality-bar-row ${isTop ? "centrality-bar-row-top" : ""}">
          <span class="centrality-bar-label" title="${escapeHtml(station)}">${escapeHtml(station)}</span>
          <div class="centrality-bar-track">
            <div
              class="centrality-bar-fill"
              style="width:${width}%; background:${metric.color}"
            ></div>
          </div>
          <span class="centrality-bar-value">${score.toFixed(3)}</span>
        </div>
      `;
    })
    .join("");

  return `
    <article class="centrality-chart-card">
      <header class="centrality-chart-header">
        <h4>${metric.title}</h4>
        <p>${metric.subtitle}</p>
        <p class="centrality-chart-top">
          Station stratégique : <strong>${escapeHtml(top.station)}</strong>
          <span>(${top.score})</span>
        </p>
      </header>
      <div class="centrality-bars">${bars}</div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
