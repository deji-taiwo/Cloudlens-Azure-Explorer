(function(){
  "use strict";

  var SIZES = {
    small:  { label:"Small",  rate:64  },
    medium: { label:"Medium", rate:128 },
    large:  { label:"Large",  rate:256 }
  };
  var ENVS = {
    dev:     { label:"Development", uptime:0.40 },
    staging: { label:"Staging",     uptime:0.70 },
    prod:    { label:"Production",  uptime:1.00 }
  };
  var REGIONS = [
    { id:"southcentralus", name:"South Central US", place:"San Antonio, Texas", mult:1.00, latency:12,  paired:"North Central US", az:"Yes", services:"Broad",   tag:["good","Closest to Dallas"] },
    { id:"centralus",      name:"Central US",       place:"Iowa",               mult:0.97, latency:28,  paired:"East US 2",        az:"Yes", services:"Broad",   tag:["good","Lowest modeled cost"] },
    { id:"eastus",         name:"East US",          place:"Virginia",           mult:1.00, latency:38,  paired:"West US",          az:"Yes", services:"Broadest",tag:["mid","Most services first"] },
    { id:"westus2",        name:"West US 2",        place:"Washington",         mult:1.04, latency:52,  paired:"West Central US",  az:"Yes", services:"Broad",   tag:["mid","West-coast users"] },
    { id:"westeurope",     name:"West Europe",      place:"Netherlands",        mult:1.12, latency:112, paired:"North Europe",     az:"Yes", services:"Broad",   tag:["warn","EU data residency"] }
  ];
  var REDUNDANCY = [
    { id:"LRS",  full:"Locally redundant storage", mult:1.00, durability:"11 nines", survives:"Drive / rack failure",
      plain:"Three copies in one datacenter. Cheapest option — a datacenter-level event puts the data at risk. Fine for rebuildable data.",
      diagram:'<div class="dc"><div class="copies"><span class="copy"></span><span class="copy"></span><span class="copy"></span></div><span>1 datacenter</span></div>' },
    { id:"ZRS",  full:"Zone-redundant storage", mult:1.28, durability:"12 nines", survives:"A full availability-zone outage",
      plain:"One copy in each of three availability zones in the region. The production default for most workloads.",
      diagram:'<div class="dc"><div class="copies"><span class="copy"></span></div><span>Zone 1</span></div><div class="dc"><div class="copies"><span class="copy"></span></div><span>Zone 2</span></div><div class="dc"><div class="copies"><span class="copy"></span></div><span>Zone 3</span></div>' },
    { id:"GRS",  full:"Geo-redundant storage", mult:2.00, durability:"16 nines", survives:"Loss of the entire primary region",
      plain:"LRS locally, replicated to the paired region hundreds of miles away. Read access to the secondary needs RA-GRS.",
      diagram:'<div class="dc"><div class="copies"><span class="copy"></span><span class="copy"></span><span class="copy"></span></div><span>Primary region</span></div><span class="arrow" aria-hidden="true">→</span><div class="dc"><div class="copies"><span class="copy alt"></span><span class="copy alt"></span><span class="copy alt"></span></div><span>Paired region</span></div>' },
    { id:"GZRS", full:"Geo-zone-redundant storage", mult:2.56, durability:"16 nines", survives:"Zone outage and region loss",
      plain:"ZRS in the primary region plus replication to the paired region. Maximum durability Azure offers — at the maximum storage price.",
      diagram:'<div class="dc"><div class="copies"><span class="copy"></span><span class="copy"></span><span class="copy"></span></div><span>3 zones, primary</span></div><span class="arrow" aria-hidden="true">→</span><div class="dc"><div class="copies"><span class="copy alt"></span><span class="copy alt"></span><span class="copy alt"></span></div><span>Paired region</span></div>' }
  ];
  var RICE = [
    { feat:"Region comparison", note:"Cost, latency, paired region side by side", r:8,  i:3, c:0.9, e:3, ship:"now" },
    { feat:"Workload estimator", note:"Sliders in, monthly / annual cost out",     r:10, i:3, c:0.9, e:4, ship:"now" },
    { feat:"Redundancy visualizer", note:"LRS / ZRS / GRS / GZRS in plain language", r:6, i:2, c:0.8, e:2, ship:"now" },
    { feat:"Budget alerts", note:"Modeled vs. actual spend drift",              r:7,  i:3, c:0.7, e:5, ship:"next" },
    { feat:"Right-sizing recommendations", note:"From real utilization data",   r:6,  i:3, c:0.6, e:6, ship:"later" },
    { feat:"Live Retail Prices API", note:"Replace illustrative dataset",         r:9,  i:2, c:0.5, e:8, ship:"next" }
  ];

  var state = { env:"prod", size:"medium", instances:6, storage:2000, egress:800,
                region:"southcentralus", redundancy:"ZRS" };

  function $(id){ return document.getElementById(id); }
  function region(){ return REGIONS.filter(function(r){return r.id===state.region;})[0]; }
  function redundancy(){ return REDUNDANCY.filter(function(r){return r.id===state.redundancy;})[0]; }
  function money(n){
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  function estimate(regionId, redundancyId){
    var reg = REGIONS.filter(function(r){return r.id===regionId;})[0];
    var red = REDUNDANCY.filter(function(r){return r.id===redundancyId;})[0];
    var compute = SIZES[state.size].rate * state.instances * ENVS[state.env].uptime * reg.mult;
    var storage = state.storage * 0.018 * red.mult * reg.mult;
    var egress  = state.egress * 0.087;
    return { compute:compute, storage:storage, egress:egress, total:compute+storage+egress };
  }

  /* --- build region cards --- */
  var regionGrid = $("region-grid");
  REGIONS.forEach(function(r){
    var b = document.createElement("button");
    b.type = "button"; b.className = "region"; b.dataset.region = r.id;
    b.setAttribute("aria-pressed", r.id === state.region ? "true" : "false");
    b.innerHTML =
      '<span class="rname">' + r.name + '<span class="check" aria-hidden="true">✓</span></span>' +
      '<div class="rplace">' + r.place + '</div>' +
      '<dl>' +
      '<div><dt>Relative cost</dt><dd>' + r.mult.toFixed(2) + '×</dd></div>' +
      '<div><dt>Latency from Dallas</dt><dd>~' + r.latency + ' ms</dd></div>' +
      '<div><dt>Availability zones</dt><dd>' + r.az + '</dd></div>' +
      '<div><dt>Service coverage</dt><dd>' + r.services + '</dd></div>' +
      '<div><dt>Paired region</dt><dd>' + r.paired + '</dd></div>' +
      '<div><dt>This workload</dt><dd data-region-cost="' + r.id + '">—</dd></div>' +
      '</dl>' +
      '<span class="tag ' + r.tag[0] + '">' + r.tag[1] + '</span>';
    b.addEventListener("click", function(){ state.region = r.id; render(); });
    regionGrid.appendChild(b);
  });

  /* --- build redundancy cards --- */
  var redGrid = $("red-grid");
  REDUNDANCY.forEach(function(r){
    var b = document.createElement("button");
    b.type = "button"; b.className = "red"; b.dataset.red = r.id;
    b.setAttribute("aria-pressed", r.id === state.redundancy ? "true" : "false");
    b.innerHTML =
      '<span class="abbr">' + r.id + '<span class="check" aria-hidden="true">✓</span></span>' +
      '<div class="full">' + r.full + '</div>' +
      '<div class="diagram" aria-hidden="true">' + r.diagram + '</div>' +
      '<dl>' +
      '<div><dt>Storage cost</dt><dd>' + r.mult.toFixed(2) + '× LRS</dd></div>' +
      '<div><dt>Durability</dt><dd>' + r.durability + '</dd></div>' +
      '<div><dt>Survives</dt><dd>' + r.survives + '</dd></div>' +
      '</dl>' +
      '<p class="plain">' + r.plain + '</p>';
    b.addEventListener("click", function(){ state.redundancy = r.id; render(); });
    redGrid.appendChild(b);
  });

  /* --- RICE table --- */
  var rice = $("rice-table");
  var head = document.createElement("div");
  head.className = "rice-row head";
  head.innerHTML = "<span>Feature</span><span class='num'>Reach</span><span class='num'>Impact</span>" +
    "<span class='num'>Confidence</span><span class='num'>Effort</span><span class='score' style='font-size:12.5px;color:var(--muted)'>RICE</span>";
  rice.appendChild(head);
  RICE.slice().sort(function(a,b){ return (b.r*b.i*b.c/b.e) - (a.r*a.i*a.c/a.e); }).forEach(function(f){
    var score = (f.r * f.i * f.c / f.e).toFixed(1);
    var row = document.createElement("div");
    row.className = "rice-row";
    row.innerHTML =
      '<span class="feat"><b>' + f.feat + ' <span class="ship ' + (f.ship==="now"?"now":"later") + '">' +
        (f.ship==="now" ? "MVP" : f.ship) + '</span></b><span>' + f.note + '</span></span>' +
      '<span class="num" data-l="Reach">' + f.r + '</span>' +
      '<span class="num" data-l="Impact">' + f.i + '</span>' +
      '<span class="num" data-l="Confidence">' + Math.round(f.c*100) + '%</span>' +
      '<span class="num" data-l="Effort">' + f.e + '</span>' +
      '<span class="score">' + score + '</span>';
    rice.appendChild(row);
  });

  /* --- controls --- */
  function segWire(id, key, attr){
    var seg = $(id);
    seg.addEventListener("click", function(ev){
      var btn = ev.target.closest("button");
      if(!btn) return;
      state[key] = btn.dataset[attr];
      render();
    });
  }
  segWire("env-seg", "env", "env");
  segWire("size-seg", "size", "size");

  [["instances","instances"],["storage","storage"],["egress","egress"]].forEach(function(pair){
    $(pair[0]).addEventListener("input", function(ev){
      state[pair[1]] = Number(ev.target.value);
      render();
    });
  });

  document.querySelectorAll("[data-preset]").forEach(function(btn){
    btn.addEventListener("click", function(){
      var p = btn.dataset.preset;
      if(p === "cheap"){ state.region = "centralus"; state.redundancy = "LRS"; }
      if(p === "balanced"){ state.region = "southcentralus"; state.redundancy = "ZRS"; }
      if(p === "resilient"){ state.region = "southcentralus"; state.redundancy = "GZRS"; }
      render();
      document.getElementById("estimator").scrollIntoView({behavior:"smooth", block:"start"});
    });
  });

  function recommendation(est){
    var reg = region(), red = redundancy(), lines = [];
    var cheapest = estimate("centralus", "LRS").total;
    var balanced = estimate("southcentralus", "ZRS").total;

    if(state.env === "prod" && state.redundancy === "LRS"){
      lines.push("<strong>Risk flag:</strong> production on LRS means one datacenter event can take this data with it. ZRS adds zone-level protection for about " +
        money(estimate(state.region,"ZRS").total - est.total) + "/month more at this storage size.");
    } else if(state.env !== "prod" && (state.redundancy === "GRS" || state.redundancy === "GZRS")){
      lines.push("<strong>Likely over-provisioned:</strong> geo-redundant storage on a " + ENVS[state.env].label.toLowerCase() +
        " environment is paying production prices for rebuildable data. LRS would save about " +
        money(est.total - estimate(state.region,"LRS").total) + "/month.");
    } else if(state.region === "westeurope"){
      lines.push("<strong>Latency trade-off:</strong> West Europe models ~112 ms from Dallas vs. ~12 ms for South Central US. Worth it for EU data residency — hard to justify on cost or speed alone.");
    } else if(state.region === "centralus" && state.redundancy === "LRS"){
      lines.push("<strong>This is the cheapest defensible posture</strong> for rebuildable data. If this workload becomes customer-facing production, step up to South Central US + ZRS (" +
        money(balanced) + "/month) for Dallas latency and zone protection.");
    } else {
      lines.push("<strong>Balanced call:</strong> " + reg.name + " at ~" + reg.latency + " ms from Dallas with " + red.id +
        " storage (" + red.survives.toLowerCase() + ") is a posture you can defend to engineering and finance in the same meeting.");
    }

    if(est.egress > est.compute * 0.35 && state.egress > 0){
      lines.push("Egress is " + Math.round(est.egress / est.total * 100) + "% of this bill — unusually high. A CDN or keeping traffic inside Azure would move this number more than any region change.");
    } else if(est.total - cheapest > 40 && !(state.region === "centralus" && state.redundancy === "LRS")){
      lines.push("The cheapest posture (Central US + LRS) models at " + money(cheapest) + "/month — you're paying " +
        money(est.total - cheapest) + "/month above it for latency and resilience. That's the trade to name explicitly in review.");
    }
    return lines.map(function(l){ return "<p>" + l + "</p>"; }).join("");
  }

  function render(){
    /* sync controls */
    document.querySelectorAll("#env-seg button").forEach(function(b){
      b.setAttribute("aria-pressed", b.dataset.env === state.env ? "true" : "false");
    });
    document.querySelectorAll("#size-seg button").forEach(function(b){
      b.setAttribute("aria-pressed", b.dataset.size === state.size ? "true" : "false");
    });
    document.querySelectorAll(".region").forEach(function(b){
      b.setAttribute("aria-pressed", b.dataset.region === state.region ? "true" : "false");
    });
    document.querySelectorAll(".red").forEach(function(b){
      b.setAttribute("aria-pressed", b.dataset.red === state.redundancy ? "true" : "false");
    });
    $("instances-val").textContent = state.instances;
    $("storage-val").textContent = state.storage.toLocaleString("en-US") + " GB";
    $("egress-val").textContent = state.egress.toLocaleString("en-US") + " GB";

    var est = estimate(state.region, state.redundancy);
    $("summary-ctx").textContent = ENVS[state.env].label + " · " + state.instances + " × " +
      SIZES[state.size].label + " · " + region().name + " · " + state.redundancy;
    $("total").innerHTML = money(est.total) + "<span> / month</span>";
    $("annual").textContent = money(est.total * 12);
    $("cost-compute").textContent = money(est.compute);
    $("cost-storage").textContent = money(est.storage);
    $("cost-egress").textContent = money(est.egress);
    $("bar-compute").style.width = (est.compute / est.total * 100) + "%";
    $("bar-storage").style.width = (est.storage / est.total * 100) + "%";
    $("bar-egress").style.width = (est.egress / est.total * 100) + "%";

    /* delta vs priciest region at same redundancy */
    var priciest = Math.max.apply(null, REGIONS.map(function(r){ return estimate(r.id, state.redundancy).total; }));
    var saving = priciest - est.total;
    $("delta").textContent = saving > 1
      ? "Saves " + money(saving) + "/month (" + money(saving * 12) + "/yr) vs. the priciest region modeled for this workload."
      : "This is the priciest region modeled for this workload — make sure latency or residency justifies it.";

    $("reco-body").innerHTML = recommendation(est);

    /* per-region workload cost */
    REGIONS.forEach(function(r){
      var el = document.querySelector('[data-region-cost="' + r.id + '"]');
      if(el) el.textContent = money(estimate(r.id, state.redundancy).total) + "/mo";
    });

    /* presets */
    $("preset-cheap-cost").innerHTML = money(estimate("centralus","LRS").total) + "<span> / month</span>";
    $("preset-balanced-cost").innerHTML = money(estimate("southcentralus","ZRS").total) + "<span> / month</span>";
    $("preset-resilient-cost").innerHTML = money(estimate("southcentralus","GZRS").total) + "<span> / month</span>";
  }

  render();
})();
