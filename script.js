const margin = { top: 125, right: 25, bottom: 25, left: 125 };
const width = 960;
const height = 960;
const tailleMatrice = 800;

const svg = d3.select("#visu-tp4")
  .append("svg")
  .attr("viewBox", `0 0 ${width} ${height}`)
  .attr("width", width)
  .attr("height", height)
  .append("g")
  .attr("transform", `translate(${margin.left},${margin.top})`);

const tooltip = d3.select("#tooltip");


d3.json("data/got_social_graph.json").then(function(graph) {
  const nodes = graph.nodes;
  const links = graph.links;
  const noms = new Map(nodes.map(d => [Number(d.id), d.character]));

  const adjacencymatrix = createAdjacencyMatrix(nodes, links, undefined, true);

  const maxWeight = d3.max(adjacencymatrix, d => +d.weight) || 1;
  const scale = d3.scaleQuantize()
    .domain([0, maxWeight])
    .range(d3.schemeBlues[9]);

  const zones = [...new Set(nodes.map(d => d.zone))].sort(d3.ascending);
  const zoneScale = d3.scaleOrdinal()
    .domain(zones)
    .range(d3.schemeCategory10);

  const opacityScale = d3.scaleLinear()
    .domain([0, maxWeight])
    .range([0.2, 1]);

  const echellexy = d3.scaleBand()
    .range([0, tailleMatrice])
    .domain(nodes.map(d => d.id))
    .paddingInner(0.08)
    .round(true);

  const matrixViz = svg.append("g")
    .attr("class", "cells")
    .selectAll("rect")
    .data(adjacencymatrix)
    .join("rect")
    .attr("class", "cell")
    .attr("x", d => echellexy(d.x))
    .attr("y", d => echellexy(d.y))
    .attr("width", echellexy.bandwidth())
    .attr("height", echellexy.bandwidth())
    .style("fill", d => {
      if (+d.weight <= 0) return "#eff2f5";
      if (String(d.zone_s) === String(d.zone_t)) return zoneScale(d.zone_s);
      return scale(+d.weight);
    })
    .style("fill-opacity", d => +d.weight > 0 ? opacityScale(+d.weight) : 1)
    .style("stroke", "white")
    .style("stroke-width", "0.2px")
    .on("mouseover", function(event, d) {
      const source = noms.get(Number(d.x)) ?? `Personnage ${d.x}`;
      const cible = noms.get(Number(d.y)) ?? `Personnage ${d.y}`;
      tooltip.style("opacity", 1)
        .text(`${source} ↔ ${cible} · Poids : ${d.weight}`);
      rows.select("text").classed("active", n => Number(n.id) === Number(d.y));
      columns.select("text").classed("active", n => Number(n.id) === Number(d.x));
    })
    .on("mousemove", function(event) {
      tooltip
        .style("left", (event.pageX + 12) + "px")
        .style("top", (event.pageY - 28) + "px");
    })
    .on("mouseout", function() {
      tooltip.style("opacity", 0);
      rows.select("text").classed("active", false);
      columns.select("text").classed("active", false);
    });

  const rows = svg.append("g")
    .attr("class", "row-labels")
    .selectAll("g")
    .data(nodes)
    .join("g")
    .attr("transform", d => `translate(-8, ${echellexy(d.id) + echellexy.bandwidth() / 2})`);

  rows.append("text")
    .attr("text-anchor", "end")
    .attr("dominant-baseline", "middle")
    .text(d => d.character);

  const columns = svg.append("g")
    .attr("class", "column-labels")
    .selectAll("g")
    .data(nodes)
    .join("g")
    .attr("transform", d => `translate(${echellexy(d.id) + echellexy.bandwidth() / 2}, -8) rotate(-90)`);

  columns.append("text")
    .attr("text-anchor", "start")
    .text(d => d.character);

  // Si "appearances" est absent du JSON, conserver l'ordre du fichier.
  const ordreInitial = new Map(nodes.map((d, i) => [d.id, i]));
  const apparition = d => {
    const n = Number(d.appearances);
    return d.appearances != null && Number.isFinite(n)
      ? n : ordreInitial.get(d.id);
  };

  const ordres = {
    appearances: nodes.slice()
      .sort((a, b) => d3.ascending(apparition(a), apparition(b)))
      .map(d => d.id),
    zones: nodes.slice()
      .sort((a, b) => d3.ascending(a.zone, b.zone) || d3.ascending(apparition(a), apparition(b)))
      .map(d => d.id),
    influences: nodes.slice()
      .sort((a, b) => d3.descending(+a.influence || 0, +b.influence || 0))
      .map(d => d.id)
  };

  // 9. Déplacer cellules et labels ensemble (800 ms)
  function update(newPositions) {
    echellexy.domain(newPositions);
    rows.transition().duration(800)
      .attr("transform", d => `translate(-8, ${echellexy(d.id) + echellexy.bandwidth() / 2})`);
    columns.transition().duration(800)
      .attr("transform", d => `translate(${echellexy(d.id) + echellexy.bandwidth() / 2}, -8) rotate(-90)`);
    matrixViz.transition().duration(800)
      .attr("x", d => echellexy(d.x))
      .attr("y", d => echellexy(d.y));
  }

  d3.select("#ordre").on("change", function() {
    update(ordres[this.value]);
  });

  // 10. Afficher les zones et les chiffres du graphe
  d3.select("#zones-legend")
    .selectAll("span")
    .data(zones)
    .join("span")
    .attr("class", "zone-item")
    .each(function(zone) {
      const item = d3.select(this);
      item.append("i")
        .attr("class", "legend-square")
        .style("background", zoneScale(zone));
      item.append("span").text(`Zone ${zone}`);
    });

  d3.select("#nb-personnages").text(nodes.length);
  d3.select("#nb-relations").text(links.length);
  d3.select("#poids-max").text(maxWeight);
  d3.select("#message").text("Données chargées. Changez l'ordre avec le menu déroulant.");

}).catch(function(error) {
  console.error(error);
  d3.select("#message").text(
    "Impossible de charger le graphe. Vérifiez les fichiers dans data/."
  );
});
