import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const args = parseArgs(process.argv.slice(2));

if (args.help || args.h) {
  printHelp();
  process.exit(0);
}

const customerName = required("customer-name");
const siteSlug = required("site-slug");
const namespace = args.namespace || "public";
const dashboardSlug = args["dashboard-slug"] || siteSlug.replace(/-site$/, "");
const publicUrl = required("public-url").replace(/\/+$/, "");
const hosts = normalizeHosts(args.hosts || publicUrl, publicUrl);
const output = args.output;
const customerStatus = normalizeCustomerStatus(args["customer-status"]);

const dashboardUid = `customer-${dashboardSlug}-overview`;
const dashboardFile = `customer-${dashboardSlug}-overview.json`;
const dashboardUrl = `https://grafana.tail11c6b0.ts.net/d/${dashboardUid}/customer-${dashboardSlug}?orgId=1&from=now-24h&to=now`;
const hostRegex = hosts.length === 1
  ? escapePrometheusRegex(hosts[0])
  : `(${hosts.map(escapePrometheusRegex).join("|")})`;
const podRegex = `${escapePrometheusRegex(siteSlug)}-.*`;
const dashboard = buildDashboard({
  customerName,
  dashboardSlug,
  dashboardUid,
  hostRegex,
  hosts,
  namespace,
  podRegex,
  publicUrl,
  siteSlug,
});

const json = `${JSON.stringify(dashboard, null, 2)}\n`;

if (output) {
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, json);
  console.log(`Wrote ${output}`);
  printNextSteps({ customerStatus, dashboardFile, dashboardSlug, dashboardUrl, hosts });
} else {
  process.stdout.write(json);
}

function buildDashboard(config) {
  let id = 1;
  const probeSelector = `scope="public",instance=~"${config.hostRegex}"`;
  const deploySelector = `namespace="${config.namespace}",deployment="${config.siteSlug}"`;
  const podSelector = `namespace="${config.namespace}",pod=~"${config.podRegex}"`;

  return {
    annotations: {
      list: [
        {
          builtIn: 1,
          datasource: { type: "grafana", uid: "-- Grafana --" },
          enable: true,
          hide: true,
          iconColor: "rgba(0, 211, 255, 1)",
          name: "Annotations & Alerts",
          type: "dashboard",
        },
      ],
    },
    editable: true,
    fiscalYearStartMonth: 0,
    graphTooltip: 0,
    links: [
      {
        icon: "external link",
        includeVars: false,
        keepTime: true,
        tags: [],
        targetBlank: true,
        title: `Open ${config.customerName} site`,
        type: "link",
        url: config.publicUrl,
      },
    ],
    liveNow: false,
    panels: [
      textPanel(id++, "How To Read This Dashboard", 0, 0, 24, 5, [
        `This dashboard tracks the public ${config.customerName} website and its Kubernetes workload.`,
        "",
        `Public checks come from blackbox probes for: ${config.hosts.join(", ")}.`,
        `Workload checks watch ${config.namespace}/deployment/${config.siteSlug}.`,
        "Site Status should read Up, 24h Uptime should stay near 100%, Ready Copies should stay at 3, and Missing App Copies should stay at 0.",
      ].join("\n")),
      statPanel(id++, "Site Status", 0, 5, 6, 5, `min(probe_success{${probeSelector}})`, `${config.customerName} site status`, upDownConfig()),
      statPanel(id++, "24h Uptime", 6, 5, 6, 5, `100 * avg_over_time(probe_success{scope="public",instance="${config.publicUrl}"}[24h])`, "24h uptime", percentConfig()),
      statPanel(id++, "Restarts (24h)", 12, 5, 6, 5, `sum(increase(kube_pod_container_status_restarts_total{${podSelector}}[24h]))`, "container restarts", numberConfig()),
      statPanel(id++, "Ready Copies (Target 3)", 18, 5, 6, 5, `kube_deployment_status_replicas_available{${deploySelector}}`, "available replicas", numberConfig()),
      timeseriesPanel(id++, "Availability by Public Host", 0, 10, 12, 8, `probe_success{${probeSelector}}`, "{{instance}}", upDownConfig()),
      timeseriesPanel(id++, "Response Time by Public Host", 12, 10, 12, 8, `probe_duration_seconds{${probeSelector}}`, "{{instance}}", secondsConfig()),
      timeseriesPanel(id++, "Pod CPU Load", 0, 18, 12, 8, `sum(rate(container_cpu_usage_seconds_total{${podSelector},container!="POD",image!=""}[5m]))`, "cpu cores", numberConfig()),
      timeseriesPanel(id++, "Pod Memory Load", 12, 18, 12, 8, `sum(container_memory_working_set_bytes{${podSelector},container!="POD",image!=""})`, "memory", bytesConfig()),
      timeseriesPanel(id++, "Ready Pods by Node", 0, 26, 12, 8, `sum by (node) (kube_pod_status_ready{${podSelector},condition="true"} * on (namespace, pod) group_left(node) kube_pod_info{${podSelector}})`, "{{node}}", numberConfig()),
      statPanel(id++, "Missing App Copies", 12, 26, 12, 8, `kube_deployment_status_replicas_unavailable{${deploySelector}}`, "unavailable replicas", missingConfig()),
    ],
    refresh: "30s",
    schemaVersion: 39,
    tags: ["customer", config.dashboardSlug, "public-web"],
    templating: {
      list: [
        {
          current: {
            selected: false,
            text: "Prometheus",
            value: "Prometheus",
          },
          hide: 0,
          includeAll: false,
          label: "Datasource",
          multi: false,
          name: "datasource",
          options: [],
          query: "prometheus",
          refresh: 1,
          regex: "",
          skipUrlSync: false,
          type: "datasource",
        },
      ],
    },
    time: {
      from: "now-24h",
      to: "now",
    },
    timepicker: {},
    timezone: "",
    title: `Customer - ${config.customerName}`,
    uid: config.dashboardUid,
    version: 1,
    weekStart: "",
  };
}

function textPanel(id, title, x, y, w, h, content) {
  return {
    gridPos: { h, w, x, y },
    id,
    options: {
      code: { language: "plaintext", showLineNumbers: false, showMiniMap: false },
      content,
      mode: "markdown",
    },
    title,
    type: "text",
  };
}

function statPanel(id, title, x, y, w, h, expr, legendFormat, fieldConfig) {
  return {
    datasource: datasource(),
    fieldConfig,
    gridPos: { h, w, x, y },
    id,
    options: {
      colorMode: "value",
      graphMode: "none",
      justifyMode: "auto",
      orientation: "auto",
      reduceOptions: {
        calcs: ["lastNotNull"],
        fields: "",
        values: false,
      },
      textMode: "auto",
    },
    targets: [{ expr, legendFormat, refId: "A" }],
    title,
    type: "stat",
  };
}

function timeseriesPanel(id, title, x, y, w, h, expr, legendFormat, fieldConfig) {
  return {
    datasource: datasource(),
    fieldConfig,
    gridPos: { h, w, x, y },
    id,
    options: {
      legend: {
        calcs: ["lastNotNull"],
        displayMode: "list",
        placement: "bottom",
        showLegend: true,
      },
      tooltip: {
        mode: "single",
        sort: "none",
      },
    },
    targets: [{ expr, legendFormat, refId: "A" }],
    title,
    type: "timeseries",
  };
}

function datasource() {
  return { type: "prometheus", uid: "$datasource" };
}

function upDownConfig() {
  return {
    defaults: {
      color: { mode: "thresholds" },
      mappings: [
        {
          options: {
            0: { color: "red", text: "Down" },
            1: { color: "green", text: "Up" },
          },
          type: "value",
        },
      ],
      thresholds: {
        mode: "absolute",
        steps: [
          { color: "red", value: null },
          { color: "green", value: 1 },
        ],
      },
      unit: "none",
    },
    overrides: [],
  };
}

function percentConfig() {
  return {
    defaults: {
      color: { mode: "thresholds" },
      decimals: 2,
      thresholds: {
        mode: "absolute",
        steps: [
          { color: "red", value: null },
          { color: "orange", value: 95 },
          { color: "green", value: 99 },
        ],
      },
      unit: "percent",
    },
    overrides: [],
  };
}

function missingConfig() {
  return {
    defaults: {
      color: { mode: "thresholds" },
      thresholds: {
        mode: "absolute",
        steps: [
          { color: "green", value: null },
          { color: "red", value: 1 },
        ],
      },
      unit: "short",
    },
    overrides: [],
  };
}

function secondsConfig() {
  return {
    defaults: {
      color: { mode: "palette-classic" },
      unit: "s",
    },
    overrides: [],
  };
}

function bytesConfig() {
  return {
    defaults: {
      color: { mode: "palette-classic" },
      unit: "bytes",
    },
    overrides: [],
  };
}

function numberConfig() {
  return {
    defaults: {
      color: { mode: "palette-classic" },
      unit: "short",
    },
    overrides: [],
  };
}

function normalizeHosts(rawHosts, publicUrl) {
  const values = rawHosts
    .split(",")
    .map((host) => host.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  if (!values.includes(publicUrl)) {
    values.unshift(publicUrl);
  }
  return [...new Set(values)];
}

function escapePrometheusRegex(value) {
  return value.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&");
}

function normalizeCustomerStatus(rawStatus) {
  if (!rawStatus || rawStatus === true) {
    return null;
  }
  const normalized = String(rawStatus).trim().toLowerCase();
  if (["live", "paid", "production", "active"].includes(normalized)) {
    return {
      label: "live",
      customerGroup: "live customer sites",
      customerStatusTable: "Live active customers / websites",
      commandCenterTable: "Live Customer Websites",
    };
  }
  if (["temporary", "temp", "preview", "non-live", "nonlive", "staging"].includes(normalized)) {
    return {
      label: "temporary",
      customerGroup: "none live and temps",
      customerStatusTable: "Non-live / temporary previews",
      commandCenterTable: "Temporary / Non-live Customers",
    };
  }
  console.error("Invalid --customer-status. Use live or temporary.");
  process.exit(1);
}

function parseArgs(argv) {
  const parsed = {};
  for (let i = 0; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith("--")) {
      throw new Error(`Unexpected argument: ${item}`);
    }
    const [rawKey, inlineValue] = item.slice(2).split("=", 2);
    parsed[rawKey] = inlineValue ?? argv[++i] ?? true;
  }
  return parsed;
}

function required(name) {
  const value = args[name];
  if (!value || value === true) {
    console.error(`Missing required argument: --${name}`);
    printHelp();
    process.exit(1);
  }
  return value;
}

function printHelp() {
  console.log(`Usage:
  node scripts/render-customer-dashboard.mjs \\
    --customer-name "Customer Name" \\
    --site-slug customer-site \\
    --dashboard-slug customer \\
    --customer-status live \\
    --public-url https://customer.example \\
    --hosts https://customer.example,https://www.customer.example,https://customer-preview.mixtusitsolutions.co.uk \\
    --output /home/will/spartan-gitops/clusters/spartan/platform/observability/dashboards/customer-customer-overview.json

Options:
  --namespace        Kubernetes namespace to query. Defaults to public.
  --dashboard-slug  Slug used for Grafana uid and file name. Defaults to site slug with a trailing -site removed.
  --customer-status live|temporary. Used only for the printed GitOps next steps.
  --output          File to write. If omitted, JSON is printed to stdout.`);
}

function printNextSteps({ customerStatus, dashboardFile, dashboardSlug, dashboardUrl, hosts }) {
  const statusStep = customerStatus
    ? `Customer status: ${customerStatus.label}. Use GitOps group \`${customerStatus.customerGroup}\`, customer status table \`${customerStatus.customerStatusTable}\`, and command-center table \`${customerStatus.commandCenterTable}\`.`
    : "Ask Will whether this is a live paid customer site or a temporary/non-live preview, then choose the matching GitOps group and command-center table.";
  const customerReadmeStep = customerStatus
    ? `Add the customer to \`${customerStatus.customerStatusTable}\` in clusters/spartan/apps/customers/README.md.`
    : "Add the customer to clusters/spartan/apps/customers/README.md under the status table chosen from Will's answer.";
  const commandCenterStep = customerStatus
    ? `Add one canonical public URL to \`${customerStatus.commandCenterTable}\` in clusters/spartan/platform/observability/dashboards/spartan-cluster-overview.json.`
    : "Add one canonical public URL to the matching table in clusters/spartan/platform/observability/dashboards/spartan-cluster-overview.json.";
  console.log(`
Next GitOps updates:
- ${statusStep}
- Add dashboards/${dashboardFile} to clusters/spartan/platform/observability/kustomization.yaml.
- Add these public probe targets to clusters/spartan/platform/observability/probe-spartan-endpoints.yaml:
${hosts.map((host) => `  - ${host}`).join("\n")}
- Add the private Grafana link to docs/spartan-private-links.md:
  ${dashboardUrl}
- ${customerReadmeStep}
- ${commandCenterStep}
- Add the dashboard link to the Service Hub content if the customer should appear there.
- Validate with jq and kubectl kustomize before committing Spartan GitOps.

Dashboard UID: customer-${dashboardSlug}-overview`);
}
