'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { setTimeout: delay } = require('timers/promises');

const CACHE_SCHEMA = 1;
const PROBE_TIMEOUT_MS = 3000;
const MAX_NEGATIVE_TTL_MS = 3600000;
/** The longest a tool call may run before its silent transcript counts as a stall: the host's maximum command timeout. */
const TOOL_CALL_CEILING_MS = 600000;
const ESCALATED_CHANGE_RISKS = ['migration', 'broad reasoning', 'cross domain'];
const RESERVED_CHANGE_RISKS = ['security', 'authentication', 'public contract', 'workflow gate', ...ESCALATED_CHANGE_RISKS];
/** The single review-ledger row vocabulary: allowed statuses per row type, plus the one status carrying `p` and the one carrying `f`. Emitted into every manifest and enforced on every ledger from here, so published and enforced vocabulary cannot drift. */
const LEDGER_VOCABULARY = { files: ['checked', 'n/a'], rules: ['pass', 'n/a', 'finding'], sections: ['reviewed', 'n/a'], p: 'n/a', f: 'finding' };
/** One filled ledger row, published beside the vocabulary so a reviewer reads the row shape off its own input too. Its status is taken from the vocabulary constant and paired with the key that status requires, so the example cannot teach a row the validator rejects. */
const LEDGER_ROW_EXAMPLE = { i: '<manifest id>', s: LEDGER_VOCABULARY.p, p: '<allowed n/a predicate>' };
const ROW_TYPES = Object.keys(LEDGER_VOCABULARY).filter((key) => Array.isArray(LEDGER_VOCABULARY[key]));
/** The `n_a` shape: row type, then manifest id, then its allowed predicate list. Published beside the vocabulary under its own key, because `n_a` itself carries per-dispatch content. */
const LEDGER_NA_SHAPE = Object.fromEntries(ROW_TYPES.map((type) => [type, { [LEDGER_ROW_EXAMPLE.i]: [LEDGER_ROW_EXAMPLE.p] }]));
/** Changed lines (added plus deleted) one impl-review wave carries; a larger scope divides into more waves, so no review turn holds an oversized diff. */
const WAVE_THRESHOLD_LINES = 3000;
/** Most review waves one scope divides into, so an oversized scope still ends in a bounded number of sequential reviews. */
const MAX_REVIEW_WAVES = 3;
/** Files one impl-review wave carries, so a many-file scope divides into waves even when its diff is small. */
const WAVE_THRESHOLD_FILES = 34;
/** Diff bytes one impl-review wave carries; a larger scope divides into more waves, so no review turn reads an oversized patch. */
const WAVE_THRESHOLD_BYTES = 180000;
/** Files above which one review wave gets a turn plan in its reviewer payload. */
const LARGE_WAVE_FILES = 12;
/** An audit whose touched areas track more than this many files gets a batched-read plan, which the orchestrator follows while auditing. */
const AUDIT_BATCH_THRESHOLD_FILES = 200;
/** Internal reviewers, named as `emit-manifest --reviewer` takes them. */
const INTERNAL_REVIEWERS = ['quality', 'efficiency', 'combined'];
/** The `emit-manifest --reviewer` name that emits External Review's scope manifest instead of a coverage manifest. */
const EXTERNAL_REVIEWER = 'external';
/** The single-pass internal reviewer: its manifest composes these reviewers' rubrics by reference, in order, then its own agent's rubric. */
const COMBINED_REVIEWER = 'combined';
const COMBINED_RUBRICS = ['quality', 'efficiency'];
/** Sprint workflow definitions, one `<name>.json` each, beside the phase orchestration bodies. */
const WORKFLOWS_DIR = path.join(__dirname, 'workflows');
/** The exact key set of a workflow definition; its semantics stay prose in the rule docs. */
const WORKFLOW_KEYS = ['name', 'next', 'phases', 'reviewers', 'rollback_reset'];
/** Review nodes a definition's `reviewers` and `rollback_reset` are keyed by, as `persist-review --phase` takes them. */
const REVIEW_NODES = ['design', 'impl'];
/** `NEXT:` targets that end the chain instead of naming a phase: `pr` merge mode's blocked and merged exits; `done` names completion, the closure write follows at the next sprint's start. */
const CHAIN_EXITS = ['await-merge', 'done'];
/** Severities a finding row may carry (`review-policy.md` "Severity levels"). */
const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const FINDINGS_COLUMNS = ['#', 'Severity', 'Location', 'Description', 'Suggested fix'];
/** The standing n/a predicates, each the exact text a ledger row records. The emitter authorizes one only where its condition holds; this is their sole home. */
const NA_PREDICATES = {
  phaseGate: 'outside phase gate',
  uiSurface: 'no UI surface in scope',
  perf: 'no perf budgets section and no executable file in scope',
  noBudgets: 'no budgets defined',
  noHtml: 'no HTML file in scope',
  noSelfHosting: 'self_hosting not enabled',
  noTemplated: 'no templated artefact in scope',
  pureRename: 'pure rename: identical content and mode',
  noDocs: 'no documentation file in scope',
};
/** Rubric entries each conditional predicate covers, by reviewer and id prefix, a combined manifest taking those of every rubric it composes; a prefix matching no entry fails the emit closed; `docs`, the documentation entries, is granted to a combined manifest only. */
const NA_TARGETS = {
  ui: { quality: ['UI conformance'] },
  perf: { efficiency: ['Perf budget compliance', 'Perf anti-patterns', 'Algorithmic complexity', 'Regression detection', 'Hot path identification'] },
  budgetCompliance: { efficiency: ['Perf budget compliance'] },
  html: { quality: ['HTML shell wrapping', 'Provenance', 'Traceability'] },
  selfHosting: { quality: ['Framework mode'] },
  templated: { quality: ['Template adherence'] },
  docs: { quality: ['SSoT', 'Template adherence', 'HTML shell wrapping', 'Provenance', 'Traceability', 'Persistent actuality', 'In-code doc comments', 'Stub resolution', 'Framework mode', 'Custom rules consistency'], efficiency: ['Documentation economy'] },
};
const PHASES = ['design-review', 'impl-review'];
/** The phases whose mutual transitions never rotate the decisions log: the log is read live across the whole cycle. */
const IMPL_CYCLE = ['impl', 'impl-test', 'impl-review'];
/** A decisions-log entry line, heading or one-line form; the template's example lines carry placeholders, never digits. */
const DECISION_ENTRY = /^(## |- )\d{4}-\d{2}-\d{2} /m;
/** A retro row's acting side; like its row id, an English literal under any docs language, so intake can filter on it. */
const ACTS_ON = ['consumer', 'asd'];
/** The retro tables intake reads: row-id prefix and cell positions, fixed by the retrospective template because translated headers cannot locate them. Actions may be absent (empty friction log); a systemic-proposals section never is, though it may hold no table. */
const RETRO_TABLES = [
  { section: 'actions', prefix: 'A', cells: 4, guardrail: 1, actsOn: 2, home: 3, required: false },
  { section: 'systemic-proposals', prefix: 'P', cells: 4, guardrail: 0, actsOn: 1, home: 2, required: true },
];
/** The retro backlog's one table header. */
const BACKLOG_HEADER = ['Row', 'Acts on', 'Disposition', 'Decided in', 'Guardrail'];
/** Retro backlog dispositions; `closed` is a row verified already resolved at HEAD. */
const BACKLOG_DISPOSITIONS = ['deferred', 'included', 'rejected', 'closed'];
/** The agent-memory tree as a git top-relative pathspec, so a check run from any directory scans the same files. */
const AGENT_MEMORY_PATHSPEC = ':/.claude/agent-memory';
/** Concrete work-history ordinals agent memory must not record: a sprint id, a Task, wave or iteration number, or a recorded review verdict. A placeholder such as `iter-NN` or `Task <N>` carries no digits and passes; a bare verdict word is not scanned. */
const MEMORY_HISTORY_PATTERNS = [
  /\b\d{3}-[a-z][a-z0-9]*(-[a-z0-9]+)+\b/i,
  /\bsprint[ -]?\d+\b/i,
  /\bTask \d+\b/,
  /\bwave[- ]\d+\b/i,
  /\biter-\d+\b/i,
  /\biteration \d+\b/i,
  /\[REVIEW-(design|impl)-[a-z]+\]: *(APPROVE|CONCERNS|FAIL)/,
];
/** A sprint's timing ledger file name, the one each archived sprint is scanned for. */
const TIMING_LEDGER = 'timing.jsonl';
/** Operation kinds a timing ledger records. */
const TIMING_KINDS = ['phase', 'dispatch', 'review-iteration', 'suite', 'external-review', 'user-wait'];
/** Kinds timing a single machine operation, the only ones the slow set ranks; user waits are never slow. */
const LEAF_MACHINE_KINDS = ['dispatch', 'suite', 'external-review'];
/** Close outcomes; `continued` closes an operation a recovery had closed as `interrupted` and the orchestrator carried on. */
const TIMING_OUTCOMES = ['done', 'interrupted', 'continued'];
/** Longest leaf machine operations the timing summary always lists as slow. */
const SLOW_TOP_N = 5;
/** Archived full-suite runs the suite baseline needs before it reports a median. */
const SUITE_BASELINE_MIN_SAMPLES = 3;
/** How many times its baseline median the sprint's full suite may take before it is over. */
const SUITE_OVER_FACTOR = 1.5;
/** Minutes past which a leaf machine operation is slow, and a phase stretch covered by no operation is idle. */
const SLOW_MINUTES = 30;
/** Longest commit header, `<type>(<scope>): <subject>` whole, in characters. */
const COMMIT_HEADER_MAX = 50;

/** How long a PR may report no check before it counts as having none. */
const CHECKS_GRACE_MS = 60000;
/** How long checks may stay pending before the wait gives up. */
const CHECKS_LIMIT_MS = 1800000;
/** Gap between two check reads. */
const CHECKS_POLL_MS = 10000;
/** Ceiling for one `gh pr checks` call. */
const CHECKS_READ_TIMEOUT_MS = 60000;
/** `gh` check buckets that fail a PR. */
const CHECK_FAIL_BUCKETS = ['fail', 'cancel'];

/** The `providers.md` section holding the role grant table `context` reads. */
const CONTEXT_SECTION = 'Role-scoped context';
/** Bundle files a reviewer reads from the base branch rather than the working tree. */
const BASE_REF_FILES = ['.asd/rules/review-policy.md', '.asd/rules/external-review.md', '.asd/templates/t_reliability-checklist.md'];

function stable(value) {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + stable(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

/** Returns a stable SHA-256 identity for resumable runtime evidence. */
function fingerprint(value) {
  return crypto.createHash('sha256').update(stable(value)).digest('hex');
}

function fail(message) {
  throw new Error(message);
}

function stringArray(value, name) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || item.includes('\0'))) fail(`${name} must be a string array`);
  return value;
}

/** Normalizes one declared risk; an untyped name carries the strictest target, a reserved class fails closed unless declared against the change. */
function riskEntry(value) {
  const entry = typeof value === 'string' ? { name: value, target: 'change' } : value;
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail('risks entry must be a name or a typed risk');
  if (typeof entry.name !== 'string' || entry.name.length === 0 || entry.name.includes('\0')) fail('risks entry name must be a non-empty string');
  if (entry.target !== 'change' && entry.target !== 'artifact') fail('risks entry target must be change or artifact');
  if (entry.target === 'artifact' && RESERVED_CHANGE_RISKS.includes(normalizedRiskName(entry.name))) fail(`reserved risk class is change by definition: ${entry.name}`);
  return { name: entry.name, target: entry.target };
}

function riskArray(value, name) {
  if (!Array.isArray(value)) fail(`${name} must be an array of risks`);
  return value.map(riskEntry);
}

/** Reads and shape-validates one workflow definition, `.asd/workflows/<name>.json`; an unknown name or a malformed file throws. */
function loadWorkflow(name) {
  if (typeof name !== 'string' || !/^[a-z]+$/.test(name)) fail(`workflow name invalid: ${name}`);
  const file = path.join(WORKFLOWS_DIR, `${name}.json`);
  if (!fs.existsSync(file)) fail(`unknown workflow: ${name}`);
  const malformed = (what) => fail(`${file} malformed: ${what}`);
  let definition;
  try {
    definition = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    malformed(error.message);
  }
  const isMap = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  const distinct = (value, what, allowed, empty) => {
    if (!Array.isArray(value) || (!empty && value.length === 0) || new Set(value).size !== value.length || value.some((item) => typeof item !== 'string' || !allowed(item))) malformed(`${what} must be a list of distinct valid names`);
  };
  const keyed = (value, what, keys) => {
    if (!isMap(value) || stable(Object.keys(value).sort()) !== stable(keys.slice().sort())) malformed(`${what} keys must be exactly ${keys.join(', ')}`);
  };
  keyed(definition, 'definition', WORKFLOW_KEYS);
  if (definition.name !== name) malformed(`name must be ${name}`);
  const { phases } = definition;
  distinct(phases, 'phases', (phase) => /^[a-z]+(-[a-z]+)*$/.test(phase), false);
  keyed(definition.next, 'next', phases);
  phases.forEach((phase) => distinct(definition.next[phase], `next.${phase}`, (target) => phases.includes(target) || CHAIN_EXITS.includes(target), false));
  keyed(definition.reviewers, 'reviewers', REVIEW_NODES);
  keyed(definition.rollback_reset, 'rollback_reset', REVIEW_NODES);
  REVIEW_NODES.forEach((node) => {
    distinct(definition.reviewers[node], `reviewers.${node}`, (key) => /^[a-z]+$/.test(key), true);
    distinct(definition.rollback_reset[node], `rollback_reset.${node}`, (phase) => phases.includes(phase), true);
  });
  return definition;
}

/** The name of every workflow definition. */
function workflowNames() {
  return fs.readdirSync(WORKFLOWS_DIR).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -'.json'.length));
}

/** The reviewer keys one review node accepts: the union of every definition's `reviewers[node]`. */
function reviewerKeys(node) {
  return [...new Set(workflowNames().flatMap((name) => loadWorkflow(name).reviewers[node]))];
}

/** Builds the spawn shape for a command: direct argv, or the Windows PowerShell JSON-stdin fallback. */
function buildInvocation(platform, command, args, viaPowerShell) {
  if (platform === 'win32' && (viaPowerShell || /\.(cmd|bat|ps1)$/i.test(command))) {
    return {
      file: 'powershell.exe',
      args: ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', '$ErrorActionPreference = "Stop"; try { $request = [Console]::In.ReadToEnd() | ConvertFrom-Json; $global:LASTEXITCODE = 0; & $request.command @($request.args); exit $LASTEXITCODE } catch { exit 1 }'],
      input: JSON.stringify({ command, args }),
    };
  }
  return { file: command, args };
}

function runLocal(command, args) {
  if (typeof command !== 'string' || command.length === 0 || command.includes('\0')) fail('command must be a non-empty executable path');
  stringArray(args, 'args');
  const direct = buildInvocation(process.platform, command, args);
  let result = direct.input === undefined ? spawnSync(direct.file, direct.args, {
    encoding: 'utf8', shell: false, timeout: PROBE_TIMEOUT_MS, windowsHide: true,
  }) : null;
  if (process.platform === 'win32' && (direct.input !== undefined || (result.error && result.error.code === 'ENOENT'))) {
    const plan = direct.input !== undefined ? direct : buildInvocation(process.platform, command, args, true);
    result = spawnSync(plan.file, plan.args, {
      encoding: 'utf8', input: plan.input, shell: false, timeout: PROBE_TIMEOUT_MS, windowsHide: true,
    });
  }
  return { ok: !result.error && result.status === 0, stdout: result.stdout };
}

function defaultAuthArgs(provider) {
  if (provider === 'codex') return ['login', 'status'];
  if (provider === 'claude') return ['auth', 'status', '--json'];
  fail('provider must be codex or claude');
}

function readCache(cachePath, now) {
  if (!cachePath || !fs.existsSync(cachePath)) return { schema: CACHE_SCHEMA, entries: {} };
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
  } catch (_) {
    return { schema: CACHE_SCHEMA, entries: {} };
  }
  if (!parsed || parsed.schema !== CACHE_SCHEMA || !parsed.entries || typeof parsed.entries !== 'object' || Array.isArray(parsed.entries)) return { schema: CACHE_SCHEMA, entries: {} };
  const cutoff = Number.isFinite(now) ? now : Date.now();
  const entries = {};
  for (const [key, entry] of Object.entries(parsed.entries)) {
    if (/^[a-f0-9]{64}$/.test(key) && entry && typeof entry.status === 'string' && Number.isFinite(entry.retry_after) && entry.retry_after > cutoff) entries[key] = { status: entry.status, retry_after: entry.retry_after };
  }
  return { schema: CACHE_SCHEMA, entries };
}

function writeCache(cachePath, cache) {
  if (!cachePath) return;
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify(cache) + '\n', 'utf8');
}

function authGeneration(input) {
  if (typeof input.authGeneration === 'string') return input.authGeneration;
  if (typeof input.credentialPath !== 'string' || !fs.existsSync(input.credentialPath)) return 'unknown';
  try {
    const stat = fs.statSync(input.credentialPath);
    return `${stat.mtimeMs}:${stat.size}`;
  } catch (_) {
    return 'unknown';
  }
}

function cacheKey(input, authReady, profileIdentity) {
  return fingerprint({ provider: input.provider, model: input.model, command: input.command, auth_args: profileIdentity ? [] : defaultAuthArgs(input.provider), auth_ready: authReady, auth_generation: authGeneration(input), ...(profileIdentity && { profile: profileIdentity }) });
}

/** Selects from the host and config values for both init and review. Legacy preflight callers supply the resolved values. */
function externalRoute(input) {
  if (input.host === undefined) return { provider: input.provider, command: input.command, model: input.model };
  defaultAuthArgs(input.host);
  if (input.host === 'codex' && input.codexProfile !== undefined && input.codexProfile !== '') {
    return { provider: 'codex', command: input.codexCommand || 'codex', profile: input.codexProfile };
  }
  const { loadReleaseManifest, parseCanonicalFrontmatter, readNormalized, resolveModelFamily } = require('./sync.js');
  const { meta } = parseCanonicalFrontmatter(readNormalized(path.join(__dirname, 'agents', 'asd-external-review.md')));
  const wrapped = meta[input.host];
  const provider = wrapped.wraps_cli;
  const command = (provider === 'codex' ? input.codexCommand : input.claudeCommand) || provider;
  return { provider, command, model: resolveModelFamily(loadReleaseManifest(path.dirname(__dirname)), provider, wrapped.wraps_model) };
}

/** Pins the named profile's inference route against overriding project config.
 * shortcut: read simple root TOML assignments up to the first table or multiline value. Use a TOML parser if route fields need broader syntax.
 */
function codexProfileRoute(route) {
  if (typeof route.profile !== 'string' || !/^[A-Za-z0-9_-]+$/.test(route.profile)) {
    return { status: 'profile-invalid', identity: {} };
  }
  const codexDir = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  const profileFile = path.resolve(codexDir, `${route.profile}.config.toml`);
  const identity = { file: profileFile, generation: authGeneration({ credentialPath: profileFile }), base: authGeneration({ credentialPath: path.join(codexDir, 'config.toml') }) };
  let text;
  try {
    if (!fs.statSync(profileFile).isFile()) return { status: 'profile-unavailable', identity };
    text = fs.readFileSync(profileFile, 'utf8');
  } catch (_) {
    return { status: 'profile-unavailable', identity };
  }
  const fields = new Map();
  const keys = ['model', 'model_provider', 'model_reasoning_effort'];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('[') || /^[A-Za-z0-9_-]+[ \t]*=[ \t]*(?:\[|\{|"""|'''|$)/.test(line)) break;
    const entry = /^([A-Za-z0-9_-]+)[ \t]*=[ \t]*(["'])([A-Za-z0-9_~./:@+-]+)\2[ \t]*(?:#.*)?$/.exec(line);
    if (!entry || !keys.includes(entry[1])) continue;
    if (fields.has(entry[1])) return { status: 'profile-invalid', identity };
    fields.set(entry[1], entry[3]);
  }
  const model = fields.get('model');
  const provider = fields.get('model_provider') || '';
  const effort = fields.get('model_reasoning_effort') || '';
  if (!model || !/^[A-Za-z0-9_-]+$/.test(provider) || !/^(none|minimal|low|medium|high|xhigh|max|ultra)$/.test(effort)) {
    return { status: 'profile-invalid', identity };
  }
  const args = ['exec', '--profile', route.profile, `--model=${model}`,
    '-c', `model_provider=${JSON.stringify(provider)}`, '-c', `model_reasoning_effort=${JSON.stringify(effort)}`,
    '-c', 'approval_policy="never"', '-c', 'features.apps=false', '--sandbox', 'read-only', '--ephemeral', '-'];
  return { route: { ...route, model, model_provider: provider, args }, identity: { ...identity, provider, effort } };
}

/** Checks executable and authentication locally without making a model request; reports the host platform External Review combines with its host shell to pick stdin syntax. */
function externalPreflight(input) {
  if (!input || typeof input !== 'object') fail('preflight input required');
  if (input.authArgs !== undefined) fail('authArgs are not supported');
  const route = externalRoute(input);
  const profile = route.profile === undefined ? null : codexProfileRoute(route);
  const resolved = profile?.route || route;
  const result = localReadiness({ ...input, ...resolved }, profile);
  return { ...result, ...(input.host !== undefined && { host: input.host, route: resolved }), platform: process.platform };
}

/** Probes local readiness. Codex login status covers only OpenAI auth, so named profiles use the version probe alone. */
function localReadiness(input, profile) {
  const provider = input.provider;
  const model = input.model;
  const authArgs = defaultAuthArgs(provider);
  if (profile?.status) return { status: profile.status, model_access: 'unknown', fingerprint: cacheKey(input, false, profile.identity) };
  if (typeof model !== 'string' || model.length === 0) fail('model required');
  const version = runLocal(input.command, ['--version']);
  if (!version.ok) {
    return { status: 'command-unavailable', model_access: 'unknown', fingerprint: cacheKey(input, false, profile?.identity) };
  }
  if (profile) {
    const match = /^codex(?:-cli)? (\d+)\.(\d+)\.(\d+)(?:[-+\s]|$)/.exec(version.stdout?.trim() || '');
    if (!match || (Number(match[1]) === 0 && Number(match[2]) < 134)) {
      return { status: 'profile-cli-unsupported', model_access: 'unknown', fingerprint: cacheKey(input, false, profile.identity) };
    }
  }
  const authReady = profile ? null : runLocal(input.command, authArgs).ok;
  const key = cacheKey(input, authReady, profile?.identity);
  if (authReady === false) return { status: 'authentication-unavailable', model_access: 'unknown', fingerprint: key };
  const now = Number.isFinite(input.now) ? input.now : Date.now();
  const cached = readCache(input.cachePath, now).entries[key];
  if (cached) {
    return { status: 'negative-cache', reason: cached.status, retry_after: cached.retry_after, model_access: 'unknown', fingerprint: key };
  }
  return { status: 'local-ready', model_access: 'unknown', fingerprint: key };
}

/** Stores one sanitized external-model failure for later retry control: retry-after is the provider-reported reset, capped at one hour, and one hour when none was reported, so a quota never reads as reset minutes after it hit. */
function recordExternalFailure(input) {
  if (!input || !/^[a-f0-9]{64}$/.test(input.fingerprint || '')) fail('valid fingerprint required');
  if (!['authentication', 'account-hold', 'quota', 'reachability', 'command'].includes(input.status)) fail('unsupported external failure status');
  const now = Number.isFinite(input.now) ? input.now : Date.now();
  const cap = now + MAX_NEGATIVE_TTL_MS;
  const reported = input.retryAfter === undefined || input.retryAfter === null ? cap : input.retryAfter;
  if (!Number.isFinite(reported) || reported <= now) fail('retryAfter outside bounded future');
  const retryAfter = Math.min(reported, cap);
  const cache = readCache(input.cachePath, now);
  cache.entries[input.fingerprint] = { status: input.status, retry_after: retryAfter };
  writeCache(input.cachePath, cache);
  return cache.entries[input.fingerprint];
}

function normalizedRiskName(name) {
  return name.toLowerCase().replace(/[\s_-]+/g, ' ').trim();
}

/** Selects a task class without allowing a task to move to a weaker class. A change risk forbids `mechanical`, and migration, broad reasoning and cross-domain risks select `escalated`. A failed objective check after its correction attempt first keeps the tier and asks for one effort level higher (`raiseEffort`); once `effortRaised`, it moves one tier up. A legacy `critical` prior tier reads `standard`. */
function routeTask(input) {
  if (!input || typeof input !== 'object') fail('routing input required');
  if (!['command', 'mechanical', 'standard'].includes(input.kind)) fail('routing kind invalid');
  if (typeof input.objectiveInputs !== 'boolean' || typeof input.failedObjectiveCheck !== 'boolean') fail('routing evidence incomplete');
  if (input.effortRaised !== undefined && typeof input.effortRaised !== 'boolean') fail('effortRaised invalid');
  const risks = riskArray(input.risks, 'risks');
  const checks = stringArray(input.checks, 'checks');
  if (!Number.isInteger(input.correctionAttempts) || input.correctionAttempts < 0) fail('correctionAttempts invalid');
  const tiers = ['mechanical', 'standard', 'escalated'];
  const priorTier = input.priorTier === 'critical' ? 'standard' : input.priorTier;
  if (priorTier !== undefined && !tiers.includes(priorTier)) fail('priorTier invalid');
  const changeRisks = risks.filter((risk) => risk.target === 'change');
  const escalatingRisk = changeRisks.find((risk) => ESCALATED_CHANGE_RISKS.includes(normalizedRiskName(risk.name)));
  const changeRisk = escalatingRisk || changeRisks[0];
  const artifactRisk = risks.find((risk) => risk.target === 'artifact');
  const deterministicCommand = input.kind === 'command' && input.objectiveInputs === true && checks.includes('deterministic-state');
  const mechanical = input.kind === 'mechanical' && input.objectiveInputs === true && checks.includes('deterministic-check') && checks.includes('exhaustive-match-validation');
  const failed = input.failedObjectiveCheck && input.correctionAttempts >= 1;
  const computedRank = escalatingRisk ? 2 : !changeRisk && (deterministicCommand || mechanical) ? 0 : 1;
  const priorRank = priorTier === undefined ? 0 : tiers.indexOf(priorTier);
  const clamped = priorRank > computedRank;
  const baseRank = Math.max(computedRank, priorRank);
  const raiseEffort = failed && input.effortRaised !== true;
  const tier = tiers[failed && !raiseEffort ? Math.min(baseRank + 1, 2) : baseRank];
  const execution = deterministicCommand && tier === 'mechanical' && risks.length === 0 && !failed ? 'command' : 'agent';
  const reason = raiseEffort ? 'effort-step' : changeRisk ? `risk:${changeRisk.name}` : failed ? 'failed-objective-check' : clamped ? 'no-downgrade' : artifactRisk ? `artifact-risk:${artifactRisk.name}` : execution === 'command' ? 'deterministic-command' : tier === 'mechanical' ? 'objective-mechanical' : 'normal';
  return { tier, execution, reason, raiseEffort };
}

function findingId(value) {
  return Number.isFinite(value) ? String(value) : value;
}

function rowsById(rows, expected, allowedNa, findings, label) {
  if (!Array.isArray(rows)) fail(`${label} rows must be an array`);
  const allowedStatuses = new Set(LEDGER_VOCABULARY[label]);
  const { p: naStatus, f: findingStatus } = LEDGER_VOCABULARY;
  const seen = new Set();
  for (const row of rows) {
    if (!row || typeof row.i !== 'string' || typeof row.s !== 'string') fail(`${label} row malformed`);
    if (!expected.has(row.i) || seen.has(row.i)) fail(`${label} row identity invalid: ${row.i}`);
    if (!allowedStatuses.has(row.s)) fail(`${label} status invalid: ${row.s}`);
    if (row.s === naStatus && (typeof row.p !== 'string' || !allowedNa.get(row.i).has(row.p))) fail(`${label} n/a predicate invalid: ${row.i}`);
    if (row.s !== naStatus && row.p !== undefined) fail(`${label} predicate only allowed for n/a: ${row.i}`);
    if (row.s === findingStatus && !findings.has(findingId(row.f))) fail(`${label} finding reference invalid: ${row.i}`);
    if (row.s !== findingStatus && row.f !== undefined) fail(`${label} finding reference only allowed for finding: ${row.i}`);
    seen.add(row.i);
  }
  if (seen.size !== expected.size) fail(`${label} rows incomplete`);
}

/** Returns the required manifest digest for a review coverage ledger: the manifest exactly as written, minus `digest` and the `ledger` skeleton, which carries the digest and so cannot be inside it. A manifest missing a published constant keeps the identity it was stamped with, so one written before that field existed still validates; a divergent one is digested as written and rejected on validation. */
function coverageManifestDigest(manifest) {
  if (!manifest || typeof manifest !== 'object') fail('manifest required');
  const copy = Object.assign({}, manifest);
  delete copy.digest;
  delete copy.ledger;
  return fingerprint(copy);
}

/** Validates one complete compact review ledger against phase-derived evidence. */
function validateCoverageLedger(manifest, ledger, actualFindings) {
  if (!manifest || !ledger) fail('manifest and ledger required');
  const digest = coverageManifestDigest(manifest);
  if (manifest.digest !== digest || ledger.manifest_digest !== digest) fail('ledger manifest identity invalid');
  if (manifest.vocabulary !== undefined && stable(manifest.vocabulary) !== stable(LEDGER_VOCABULARY)) fail('manifest vocabulary invalid');
  if (manifest.row_example !== undefined && stable(manifest.row_example) !== stable(LEDGER_ROW_EXAMPLE)) fail('manifest row example invalid');
  if (manifest.n_a_shape !== undefined && stable(manifest.n_a_shape) !== stable(LEDGER_NA_SHAPE)) fail('manifest n_a shape invalid');
  if (manifest.n_a !== undefined) {
    if (!manifest.n_a || typeof manifest.n_a !== 'object' || Array.isArray(manifest.n_a)) fail('manifest n_a invalid');
    for (const key of Object.keys(manifest.n_a)) if (!ROW_TYPES.includes(key)) fail(`manifest n_a unknown row type: ${key}`);
  }
  const ids = (name) => {
    if (!Array.isArray(manifest[name]) || manifest[name].some((item) => typeof item !== 'string')) fail(`manifest ${name} invalid`);
    const set = new Set(manifest[name]);
    if (set.size !== manifest[name].length) fail(`manifest ${name} duplicates`);
    return set;
  };
  const allowedNa = (label, expected) => {
    const entries = manifest.n_a && manifest.n_a[label] || {};
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) fail(`manifest n_a.${label} invalid`);
    const out = new Map();
    for (const id of expected) {
      const predicates = entries[id] || [];
      if (!Array.isArray(predicates) || predicates.some((value) => typeof value !== 'string' || value.length === 0)) fail(`manifest n_a.${label}.${id} invalid`);
      out.set(id, new Set(predicates));
    }
    for (const id of Object.keys(entries)) if (!expected.has(id)) fail(`manifest n_a.${label} unknown id: ${id}`);
    return out;
  };
  const findingIds = Array.isArray(ledger.findings) ? ledger.findings.map(findingId) : [];
  if (!Array.isArray(actualFindings) || actualFindings.some((id) => typeof id !== 'string' || id.length === 0)) fail('actual findings invalid');
  if (findingIds.some((id) => typeof id !== 'string' || id.length === 0) || new Set(findingIds).size !== findingIds.length || stable(findingIds.slice().sort()) !== stable(actualFindings.slice().sort())) fail('ledger findings invalid');
  const findings = new Set(findingIds);
  const files = ids('files');
  const rules = ids('rules');
  const sections = ids('sections');
  rowsById(ledger.files, files, allowedNa('files', files), findings, 'files');
  rowsById(ledger.rules, rules, allowedNa('rules', rules), findings, 'rules');
  rowsById(ledger.sections || [], sections, allowedNa('sections', sections), findings, 'sections');
  return { ok: true };
}

/** Stamps every published constant into an emitted manifest, sets its digest, and adds the ledger skeleton the reviewer completes: the digest pre-filled, no findings, one row per manifest id with its status left to fill. */
function stampManifest(manifest) {
  const stamped = Object.assign({}, manifest, { vocabulary: LEDGER_VOCABULARY, row_example: LEDGER_ROW_EXAMPLE, n_a_shape: LEDGER_NA_SHAPE });
  const digest = coverageManifestDigest(stamped);
  const rows = (ids) => ids.map((id) => ({ i: id }));
  return Object.assign(stamped, { digest, ledger: { manifest_digest: digest, findings: [], files: rows(stamped.files), rules: rows(stamped.rules), sections: rows(stamped.sections) } });
}

/** Parses a reviewer's `## Review rubric`: rule ids are its `###` headings, else its bullets' bold lead-in labels; section ids are its `###` headings. */
function rubricIds(markdown) {
  if (typeof markdown !== 'string') fail('rubric markdown required');
  const rubric = markdown.replace(/\r\n/g, '\n').split(/^## Review rubric *$/m)[1];
  if (rubric === undefined) fail('reviewer has no ## Review rubric');
  const body = rubric.split(/^## /m)[0];
  const sections = [...body.matchAll(/^### (.+)$/gm)].map((match) => match[1].trim());
  const rules = sections.length > 0 ? sections : [...body.matchAll(/^- \*\*(.+?)\*\*/gm)].map((match) => match[1]);
  if (rules.length === 0) fail('reviewer rubric has no entries');
  return { rules, sections };
}

/** A UI surface: `.html`/`.htm` outside `.asd/` or under `.asd/templates/`, a stylesheet, component-framework or Unity UI Toolkit file, or any file under a `ui`/`components`/`views`/`pages` path segment, matched case-insensitively. */
function isUiSurface(file) {
  const lower = file.toLowerCase();
  if (/\.html?$/.test(lower)) return !lower.startsWith('.asd/') || lower.startsWith('.asd/templates/');
  return /\.(css|scss|less|jsx|tsx|vue|svelte|uxml|uss|tss)$/i.test(file) || /(^|\/)(ui|components|views|pages)\//i.test(file);
}

/** An executable file is anything that is not prose, config or markup, so an unrecognised extension keeps the performance sections reviewed. */
function isExecutable(file) {
  return !/\.(md|json|ya?ml|toml|html?|txt)$/i.test(file);
}

/** A templated artefact: basename equal to a template name (so `AGENTS.md`/`CLAUDE.md` at any depth), or a path under `.asd/templates/`, `docs/` or `.asd/sprints/`. */
function isTemplated(file, templates) {
  return templates.includes(file.split('/').pop()) || /^(\.asd\/templates\/|docs\/|\.asd\/sprints\/)/.test(file);
}

/** Every `t_<name>` file under a templates directory, at any depth, as `<name>`. */
function templateNames(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? templateNames(path.join(dir, entry.name)) : entry.name.startsWith('t_') ? [entry.name.slice(2)] : []));
}

/** A documentation file: prose (Markdown, reStructuredText, AsciiDoc, plain text) or a templated artefact, whatever its extension. */
function isDocumentation(file, templates) {
  return /\.(md|mdx|markdown|rst|adoc|txt)$/i.test(file) || isTemplated(file, templates);
}

/** Maps every rule id to the standing n/a predicates its condition authorizes for this dispatch; `parts` maps each reviewer whose rubric the manifest holds to its rule ids. */
function standingPredicates(input, parts, ids, customRules, templates) {
  const rubrics = Object.keys(parts);
  const granted = new Map(ids.map((id) => [id, []]));
  const targets = (key) => rubrics.flatMap((name) => NA_TARGETS[key][name] || []).map((prefix) => ids.find((id) => id.startsWith(prefix)) || fail(`rubric entry missing for n/a predicate: ${prefix}`));
  const grant = (key, predicate) => targets(key).forEach((id) => granted.get(id).push(predicate));
  const otherPhase = PHASES.find((phase) => phase !== input.phase);
  const hasBudgets = Object.entries(customRules).some(([file, text]) => file.endsWith('custom-coding-rules.md') && /^#+ [^\n]*perf[^\n]*budget/im.test(text));
  Object.keys(NA_TARGETS).forEach(targets);
  ids.filter((id) => id.includes(otherPhase) && !id.includes(input.phase)).forEach((id) => granted.get(id).push(NA_PREDICATES.phaseGate));
  if (!input.files.some((file) => /\.html?$/i.test(file))) grant('html', NA_PREDICATES.noHtml);
  if (input.selfHosting !== true) grant('selfHosting', NA_PREDICATES.noSelfHosting);
  if (!input.files.some((file) => isTemplated(file, templates))) grant('templated', NA_PREDICATES.noTemplated);
  if (rubrics.includes(COMBINED_REVIEWER) && !(input.scopeFiles || input.files).some((file) => isDocumentation(file, templates))) grant('docs', NA_PREDICATES.noDocs);
  if (input.phase === 'design-review') {
    if (!input.files.some((file) => /(^|\/)(ux-spec\.html|design-md-delta\.yaml)$|(^|\/)design\/mockups\//.test(file))) grant('ui', NA_PREDICATES.phaseGate);
    return granted;
  }
  if (!input.files.some(isUiSurface)) grant('ui', NA_PREDICATES.uiSurface);
  if (!hasBudgets && !input.files.some(isExecutable)) grant('perf', NA_PREDICATES.perf);
  if (!hasBudgets) grant('budgetCompliance', NA_PREDICATES.noBudgets);
  return granted;
}

/** Emits one reviewer's stamped coverage manifest over its whole file list; `scopeFiles` (default `files`) is the diff scope the docs predicate judges, so appended test-plan paths never void it; `checklist` is the `{id, check, severity}` items whose ids join the rules; `rubric` is its agent markdown, or a combined reviewer's `{reviewer: markdown}` map whose rubrics compose in order. */
function emitCoverageManifest(input) {
  if (!input || typeof input !== 'object') fail('emit input required');
  if (!PHASES.includes(input.phase)) fail('phase must be design-review or impl-review');
  const files = stringArray(input.files, 'files');
  const customRules = input.customRules || {};
  const composed = input.rubric !== null && typeof input.rubric === 'object' ? input.rubric : { [input.reviewer]: input.rubric };
  const rubrics = Object.values(composed).map(rubricIds);
  const rubric = { rules: rubrics.flatMap((part) => part.rules), sections: rubrics.flatMap((part) => part.sections) };
  const checklist = input.checklist === undefined ? [] : input.checklist;
  const rules = rubric.rules.concat(Object.keys(customRules), checklist.map((item) => item.id));
  if (new Set(rules).size !== rules.length) fail('rubric, custom-rule and checklist ids must be distinct');
  const templates = input.templates === undefined ? [] : stringArray(input.templates, 'templates');
  const granted = standingPredicates(input, Object.fromEntries(Object.keys(composed).map((name, i) => [name, rubrics[i].rules])), rules, customRules, templates);
  const naFor = (ids) => Object.fromEntries(ids.map((id) => [id, granted.get(id)]).filter(([, predicates]) => predicates.length > 0));
  const renamed = new Set(input.pureRenames === undefined ? [] : stringArray(input.pureRenames, 'pureRenames'));
  return stampManifest({
    reviewer: input.reviewer,
    phase: input.phase,
    files,
    rules,
    ...(checklist.length > 0 ? { checklist } : {}),
    sections: rubric.sections,
    n_a: { files: Object.fromEntries(files.filter((file) => renamed.has(file)).map((file) => [file, [NA_PREDICATES.pureRename]])), rules: naFor(rules), sections: naFor(rubric.sections) },
  });
}

/** A test file: under a `test`/`tests`/`__tests__`/`spec`/`specs` path segment or a dotted one carrying it (`Core.Tests/`, `Game.Tests.Unit/`), or a basename in a common test naming convention. Heuristic: a miss only sends a minor test-only finding through review-fix instead of the in-place test fix. */
function isTest(file) {
  return /(^|\/)([^/]*\.)?(test|tests|__tests__|spec|specs)(\.[^/]*)?\//i.test(file) || /\.(test|spec)\.|^test_|_test\.|Tests?\./.test(file.split('/').pop());
}

/** One reviewer's file list, the single selector every manifest is built from: every reviewer gets the whole scope, impl-review Quality and Combined plus the explicitly passed test-plan paths, which the scope pathspec excludes. */
function reviewerFiles(phase, reviewer, files, testPlan) {
  if (phase !== 'impl-review' || (reviewer !== 'quality' && reviewer !== COMBINED_REVIEWER)) return files;
  return [...new Set(files.concat(testPlan))];
}

/** Reads a reviewer ledger from bare JSON, or from the one fenced block carrying `manifest_digest` inside the reviewer's returned text. */
function ledgerFromText(text) {
  const parse = (candidate) => {
    try { return JSON.parse(candidate); } catch (_) { return undefined; }
  };
  const bare = parse(text);
  if (bare !== undefined) return bare;
  const blocks = [...text.matchAll(/^```[^\n]*\r?\n([\s\S]*?)^```/gm)].map((match) => parse(match[1])).filter((value) => value && typeof value === 'object' && value.manifest_digest !== undefined);
  if (blocks.length !== 1) fail('ledger must be JSON or returned text with exactly one fenced ledger block');
  return blocks[0];
}

/** Splits one markdown table row into trimmed cells, honouring `\|` escapes and dropping one enclosing backtick pair. */
function tableCells(line) {
  return line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|').replace(/^`([^`]*)`$/, '$1'));
}

/** The routing markers a finding's Description carries: `pre_existing` when it opens with `pre-existing:`, `checklist` as the distinct `CL-N` ids it cites; a marker it does not carry is absent. */
function findingMarkers(description) {
  const cited = [...new Set(description.match(/\bCL-\d+\b/g) || [])];
  return { ...(description.startsWith('pre-existing:') ? { pre_existing: true } : {}), ...(cited.length > 0 ? { checklist: cited } : {}) };
}

/** A review's findings as `{id, severity, location}` plus the `findingMarkers` of their Description, read by column position from its first table: `t_review.md`'s Findings or the external report's Kept findings, whose header must have `FINDINGS_COLUMNS.length` columns led by `#`, so an extra column is never read as another. Headings follow the docs language, so the check is the column count and the `#` id column, not the heading text (a reordered translated header is not detectable). An empty table is header and separator only; a `—` id row is skipped as legacy tolerance. */
function reviewFindings(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  const start = lines.findIndex((line) => line.startsWith('|'));
  if (start === -1) fail('review has no findings table');
  const end = lines.findIndex((line, i) => i > start && !line.startsWith('|'));
  const [header, separator, ...rows] = lines.slice(start, end === -1 ? lines.length : end).map(tableCells);
  if (header.length !== FINDINGS_COLUMNS.length || header[0] !== '#') fail(`findings table must have ${FINDINGS_COLUMNS.length} columns led by #, as ${FINDINGS_COLUMNS.join(' | ')} in the template layout: ${header.join(' | ')}`);
  if (separator === undefined || separator.length !== header.length || !separator.every((cell) => /^:?-+:?$/.test(cell))) fail('findings table separator malformed');
  const seen = new Set();
  return rows.filter((cells) => cells[0] !== '—').map((cells) => {
    const [id, severity, location, description] = cells;
    if (cells.length !== header.length || id === '' || seen.has(id)) fail(`findings row malformed or id repeated: ${cells.join(' | ')}`);
    if (!SEVERITIES.includes(severity)) fail(`finding ${id} severity must be one of ${SEVERITIES.join(', ')}: ${severity}`);
    seen.add(id);
    return { id, severity, location, ...findingMarkers(description) };
  });
}

/** Drops the findings-table rows below `floor` from a validated review body, appends `dropped: <n>`, and rewrites a CONCERNS or FAIL verdict to its kept count, or to APPROVE when no row is kept — a stalemate FAIL (a FAIL verdict with a `Stalemate: <N> iterations` line) excepted, its sets being floored already. */
function applyFloor(body, floor) {
  const rank = SEVERITIES.indexOf(floor);
  const lines = body.split('\n');
  const start = lines.findIndex((line) => line.trim().startsWith('|'));
  const end = lines.findIndex((line, i) => i > start && !line.trim().startsWith('|'));
  const tableEnd = end === -1 ? lines.length : end;
  const isBelow = (line) => tableCells(line)[0] !== '—' && SEVERITIES.indexOf(tableCells(line)[1]) < rank;
  const kept = lines.filter((line, i) => i < start + 2 || i >= tableEnd || !isBelow(line));
  const dropped = lines.length - kept.length;
  const keptRows = tableEnd - start - 2 - dropped;
  const isStalemate = /\]: FAIL\s*$/.test(lines[0]) && /^Stalemate: \d+ iterations/m.test(body);
  const approve = keptRows === 0 && !isStalemate;
  const verdict = approve ? kept[0].replace(/\]: (?:CONCERNS|FAIL)(\s*)$/, ']: APPROVE$1') : kept[0];
  const text = [verdict, ...kept.slice(1)].map((line) => {
    const count = /^(CONCERNS|FAIL): \d+\s*$/.exec(line);
    if (count === null) return line;
    return approve ? 'APPROVE' : `${count[1]}: ${keptRows}`;
  }).join('\n');
  return { text: `${text.trimEnd()}\ndropped: ${dropped}\n`, dropped, approve };
}

/** The checks a reviewer's returned `text` passes before it is persisted, as `{body, verdict, findings}`: the verdict token for `phase` and `reviewer`, the findings table, and for an internal reviewer its coverage ledger against the manifest at `manifestPath`. Throws on the first failure. */
function checkReview(phase, reviewer, text, manifestPath) {
  const start = /^[ \t]*\[REVIEW-/m.exec(text);
  if (start === null) fail('returned text carries no verdict token: an interrupted dispatch, not a verdict');
  const body = text.slice(start.index).trimStart();
  const skip = reviewer === EXTERNAL_REVIEWER ? '|APPROVE \\(skipped: .+\\)' : '';
  const token = new RegExp(`^\\[REVIEW-${phase}-${reviewer}\\]: (APPROVE|CONCERNS|FAIL${skip})$`).exec(body.split(/\r?\n/, 1)[0].trimEnd());
  if (token === null) fail(`first line must be [REVIEW-${phase}-${reviewer}]: APPROVE|CONCERNS|FAIL`);
  const verdict = token[1];
  const findings = verdict.startsWith('APPROVE (') ? [] : reviewFindings(body);
  if (!verdict.startsWith('APPROVE') && findings.length === 0) fail(`${verdict} verdict lists no finding`);
  if (verdict === 'APPROVE' && findings.length > 0) fail('APPROVE verdict lists findings');
  if (INTERNAL_REVIEWERS.includes(reviewer)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    validateCoverageLedger(manifest, ledgerFromText(body), findings.map((finding) => finding.id));
  }
  return { body, verdict, findings };
}

/** Validates one reviewer's returned text (`checkReview`) and persists it, from its verdict token on, as `<reviewer>.md` (`<reviewer>.late.md` for a late return) plus `<stem>.findings.json`; an internal reviewer's manifest defaults to `<outDir>/<reviewer>.manifest.json`. `floor` (External Review only) drops below-floor rows and records the count (`applyFloor`). A written review is never overwritten, so the orchestrator's later appends survive. */
function persistReview(input) {
  const { phase, reviewer, text, outDir } = input;
  if (!REVIEW_NODES.includes(phase)) fail(`--phase must be ${REVIEW_NODES.join(' or ')}`);
  const keys = reviewerKeys(phase);
  if (!keys.includes(reviewer)) fail(`--reviewer must be one of ${keys.join(', ')}`);
  if (typeof text !== 'string' || typeof outDir !== 'string') fail('review text and output dir required');
  if (input.floor !== undefined && (reviewer !== EXTERNAL_REVIEWER || !SEVERITIES.includes(input.floor))) fail(`--floor <${SEVERITIES.join('|')}> applies to ${EXTERNAL_REVIEWER} only`);
  const { body, verdict, findings } = checkReview(phase, reviewer, text, input.manifest || path.join(outDir, `${reviewer}.manifest.json`));
  const stem = path.join(outDir, input.late ? `${reviewer}.late` : reviewer);
  if (fs.existsSync(`${stem}.md`)) fail(`${stem}.md already persisted`);
  if (input.memoryBaseline !== undefined) checkReviewMemory(reviewer, input.memoryBaseline);
  if (input.floor === undefined || verdict.startsWith('APPROVE (')) {
    fs.writeFileSync(`${stem}.findings.json`, JSON.stringify(findings) + '\n', 'utf8');
    fs.writeFileSync(`${stem}.md`, body.endsWith('\n') ? body : `${body}\n`, 'utf8');
    return { token: verdict, findings };
  }
  const floored = applyFloor(body, input.floor);
  const flooredFindings = findings.filter((finding) => SEVERITIES.indexOf(finding.severity) >= SEVERITIES.indexOf(input.floor));
  const flooredVerdict = floored.approve ? 'APPROVE' : verdict;
  fs.writeFileSync(`${stem}.findings.json`, JSON.stringify(flooredFindings) + '\n', 'utf8');
  fs.writeFileSync(`${stem}.md`, floored.text, 'utf8');
  return { token: flooredVerdict, findings: flooredFindings, dropped: floored.dropped };
}

/** Compares the code-defect identity sets (file path without line, runner failure line, failing test) of the last two impl-test entries that routed defects in a test plan's `Defects` table, a stalemate only when those entry numbers are consecutive; `D-N` ids and `impl-review` rows never take part. `digest` identifies the latest set, so a recorded answer can be keyed to it. */
function defectStalemate(markdown) {
  if (typeof markdown !== 'string') fail('test-plan markdown required');
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const section = planSection(lines, 'Defects');
  if (section === null) fail('test-plan has no ## Defects section');
  const [header, separator, ...rows] = lines.slice(section.start, section.end).flatMap((line, i) => (line.trim().startsWith('|') ? [{ at: `line ${section.start + i + 1}`, cells: tableCells(line) }] : []));
  if (header === undefined) fail(`line ${section.start}: Defects table missing`);
  const [entry, location, symptom, test] = ['Entry', 'Location', 'Symptom', 'Failing test'].map((name) => (header.cells.includes(name) ? header.cells.indexOf(name) : fail(`${header.at}: Defects table has no ${name} column`)));
  if (separator === undefined || separator.cells.length !== header.cells.length || !separator.cells.every((cell) => /^:?-+:?$/.test(cell))) fail(`${(separator || header).at}: Defects table separator malformed`);
  const byEntry = new Map();
  for (const { at, cells } of rows) {
    if (cells.length !== header.cells.length) fail(`${at}: Defects row malformed: ${cells.join(' | ')}`);
    if (cells[entry] === 'impl-review' || /^\{\{.*\}\}$/.test(cells[entry])) continue;
    if (!/^\d+$/.test(cells[entry])) fail(`${at}: Defects row Entry must be an Entry log number or impl-review: ${cells.join(' | ')}`);
    const tuples = byEntry.get(Number(cells[entry])) || new Set();
    tuples.add(stable([cells[location].replace(/:\d+(?::\d+)?$/, ''), cells[symptom], cells[test]]));
    byEntry.set(Number(cells[entry]), tuples);
  }
  const [latestEntry, previousEntry] = [...byEntry.keys()].sort((a, b) => b - a);
  if (latestEntry === undefined) return { stalemate: false, digest: null };
  const [latest, previous] = [latestEntry, previousEntry].map((key) => [...(byEntry.get(key) || [])].sort());
  return { stalemate: previousEntry === latestEntry - 1 && stable(latest) === stable(previous), digest: fingerprint(latest) };
}

function htmlText(fragment) {
  return fragment.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
}

function retroRow(table, attributes, content, ordinal) {
  const id = `${table.prefix}-${ordinal}`;
  const declared = /(?:^|\s)id="([^"]*)"/.exec(attributes);
  if (declared !== null && declared[1] !== id) fail(`${table.section} row ${ordinal} declares id ${declared[1]}, expected ${id}`);
  const cells = [...content.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => cell[1]);
  if (cells.length !== table.cells) fail(`${table.section} row ${id} has ${cells.length} cells, expected ${table.cells}`);
  const actsOn = htmlText(cells[table.actsOn]);
  if (!ACTS_ON.includes(actsOn)) fail(`${table.section} row ${id} Acts on must be ${ACTS_ON.join(' or ')}: ${actsOn}`);
  return { id, acts_on: actsOn, guardrail: htmlText(cells[table.guardrail].replace(/<\/?code>/g, '`')), home: htmlText(cells[table.home]) };
}

/** Parses a retrospective's Action and Systemic-proposal rows; a section holding no `<table>` has zero rows, a `<table>` without `<tbody>` fails. Each id is `A-N`/`P-N` from its 1-based `<tbody>` ordinal, `covered by:` rows counted, so a retro with or without `<tr id>` yields the same ids; a declared id disagreeing with its ordinal fails. */
function retroRows(html) {
  if (typeof html !== 'string') fail('retrospective html required');
  return RETRO_TABLES.flatMap((table) => {
    const section = new RegExp(`<section id="${table.section}"[^>]*>([\\s\\S]*?)</section>`).exec(html);
    if (section === null) return table.required ? fail(`retrospective has no ${table.section} section`) : [];
    if (!/<table\b/.test(section[1])) return [];
    const body = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/.exec(section[1]);
    if (body === null) fail(`retrospective ${table.section} table has no tbody`);
    return [...body[1].matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map((row, index) => retroRow(table, row[1], row[2], index + 1));
  });
}

/** Parses the retro backlog's one table, one row per `<NNN-slug>#A-N`/`#P-N` address; an unknown disposition, acting side or repeated address fails. */
function backlogRows(markdown) {
  if (typeof markdown !== 'string') fail('retro backlog markdown required');
  const lines = markdown.replace(/\r\n/g, '\n').split('\n').map((line) => line.trim());
  const headers = lines.flatMap((line, i) => (line.startsWith('|') && stable(tableCells(line)) === stable(BACKLOG_HEADER) ? [i] : []));
  if (headers.length !== 1) fail(`retro backlog must hold exactly one | ${BACKLOG_HEADER.join(' | ')} | table, found ${headers.length}`);
  const after = lines.slice(headers[0] + 1);
  const end = after.findIndex((line) => !line.startsWith('|'));
  const [separator, ...rows] = after.slice(0, end === -1 ? after.length : end).map(tableCells);
  if (separator === undefined || separator.length !== BACKLOG_HEADER.length || !separator.every((cell) => /^:?-+:?$/.test(cell))) fail('retro backlog table separator malformed');
  const seen = new Set();
  return rows.map((cells) => {
    const [row, actsOn, disposition, decidedIn, guardrail] = cells;
    if (cells.length !== BACKLOG_HEADER.length) fail(`retro backlog row malformed: ${cells.join(' | ')}`);
    if (!/^\d+-[a-z0-9-]+#[AP]-[1-9]\d*$/.test(row) || seen.has(row)) fail(`retro backlog Row invalid or repeated: ${row}`);
    if (!ACTS_ON.includes(actsOn)) fail(`retro backlog ${row} Acts on must be ${ACTS_ON.join(' or ')}: ${actsOn}`);
    if (!BACKLOG_DISPOSITIONS.includes(disposition)) fail(`retro backlog ${row} Disposition must be one of ${BACKLOG_DISPOSITIONS.join(', ')}: ${disposition}`);
    seen.add(row);
    return { row, acts_on: actsOn, disposition, decided_in: decidedIn, guardrail };
  });
}

function sprintPhase(dir) {
  const file = path.join(dir, 'state.json');
  let state;
  try {
    state = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${file} unreadable: ${error.message}`);
  }
  if (!state || typeof state.phase !== 'string') fail(`${file} has no phase`);
  return state.phase;
}

/** The highest-numbered archived sprint that reached `done` with a retrospective, or null. */
function latestRetroSprint(archived) {
  if (!fs.existsSync(archived)) return null;
  const sprints = fs.readdirSync(archived, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  return sprints.find((sprint) => fs.existsSync(path.join(archived, sprint, 'retrospective.html')) && sprintPhase(path.join(archived, sprint)) === 'done') || null;
}

/** Retro intake candidates as `{row, acts_on, guardrail, home}`: the latest closed retrospective's rows the backlog does not dispose, then the backlog's deferred rows as their retrospective states them (the backlog's Acts on/Guardrail are human-readable copies); `covered by:` rows drop. Outside a self-hosting project the latest retrospective's `asd` rows stay tagged `upstream: true`, proposals for the framework that are never dispositioned, while a deferred `asd` row drops. An absent backlog reads as empty. */
function retroCandidates(sprintsDir, backlogPath, selfHosting) {
  if (!fs.statSync(sprintsDir).isDirectory()) fail(`--sprints is not a directory: ${sprintsDir}`);
  const archived = path.join(sprintsDir, 'archived');
  const backlog = fs.existsSync(backlogPath) ? backlogRows(fs.readFileSync(backlogPath, 'utf8')) : [];
  const disposed = new Set(backlog.map((entry) => entry.row));
  const rowsOf = (sprint) => retroRows(fs.readFileSync(path.join(archived, sprint, 'retrospective.html'), 'utf8')).map((row) => ({ row: `${sprint}#${row.id}`, acts_on: row.acts_on, guardrail: row.guardrail, home: row.home }));
  const isOpen = (candidate) => !/^covered by:/i.test(candidate.guardrail);
  const isOwn = (candidate) => selfHosting || candidate.acts_on === 'consumer';
  const latest = latestRetroSprint(archived);
  const fresh = (latest === null ? [] : rowsOf(latest).filter((candidate) => !disposed.has(candidate.row) && isOpen(candidate))).map((candidate) => (isOwn(candidate) ? candidate : { ...candidate, upstream: true }));
  const deferred = backlog.filter((entry) => entry.disposition === 'deferred').map((entry) => rowsOf(entry.row.split('#')[0]).find((candidate) => candidate.row === entry.row) || fail(`retro backlog row not in its retrospective: ${entry.row}`));
  return fresh.concat(deferred.filter((candidate) => isOpen(candidate) && isOwn(candidate)));
}

const CHECKLIST_COLUMNS = 6;
const CHECKLIST_LAST_CELL = /(\|)([ \t]*)[^|]*?([ \t]*)(\|?)([ \t\r]*)$/;

/** A checklist's item rows as `{index, id, trigger, check, severity, source, lastHit}`, `index` the row's line; a row is recognised by its `CL-N` id cell and column count, never by heading text, and a malformed row or repeated id fails. */
function checklistRows(lines) {
  const seen = new Set();
  return lines.flatMap((line, index) => {
    const cells = line.trim().startsWith('|') ? tableCells(line) : [];
    if (!/^CL-\d+$/.test(cells[0])) return [];
    if (cells.length !== CHECKLIST_COLUMNS || seen.has(cells[0])) fail(`checklist row malformed or id repeated: ${line.trim()}`);
    seen.add(cells[0]);
    const [id, trigger, check, severity, source, lastHit] = cells;
    return [{ index, id, trigger, check, severity, source, lastHit }];
  });
}

/** Regex of one path glob, anchored on the whole path: `*` stays inside a segment, `**` crosses segments, `**` followed by `/` also matches no directory. */
function globRegex(glob) {
  const parts = glob.split(/(\*\*\/|\*\*|\*)/).map((part) => (part === '**/' ? '(?:.*/)?' : part === '**' ? '.*' : part === '*' ? '[^/]*' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')));
  return new RegExp(`^${parts.join('')}$`);
}

/** True when any file matches any glob of a comma-separated checklist trigger. */
function triggerMatches(trigger, files) {
  const patterns = trigger.split(',').map((glob) => glob.trim().replace(/^`|`$/g, '')).filter(Boolean).map((glob) => globRegex(glob.replace(/\\/g, '/')));
  return files.some((file) => patterns.some((pattern) => pattern.test(file.replace(/\\/g, '/'))));
}

/** The sprint number leading a `<NNN-slug>`, or null for any other text. */
function sprintOrdinal(text) {
  const match = /^(\d+)-/.exec(text);
  return match === null ? null : Number(match[1]);
}

/** Every `*.findings.json` under a directory, at any depth. */
function findingsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? findingsFiles(path.join(dir, entry.name)) : entry.name.endsWith('.findings.json') ? [path.join(dir, entry.name)] : []));
}

/** Stamps the sprint on each checklist item a findings JSON under `<sprint>/reviews/` cites as `Last hit`, leaving every other byte and the file's line endings alone, and lists the items cited plus the removal candidates: items untouched for three or more sprints, counted from `Last hit`, else the sprint in `Source`, `critical` items never. An absent checklist reports empty lists and writes nothing. */
function checklistHits(flags) {
  if (typeof flags.checklist !== 'string' || typeof flags['sprint-dir'] !== 'string') fail('--checklist <path> and --sprint-dir <sprint dir> required');
  if (!fs.existsSync(flags.checklist)) return { hit: [], candidates: [] };
  const sprint = path.basename(path.resolve(flags['sprint-dir']));
  const current = sprintOrdinal(sprint);
  if (current === null) fail(`--sprint-dir must end in <NNN-slug>: ${sprint}`);
  const cited = new Set(findingsFiles(path.join(flags['sprint-dir'], 'reviews')).flatMap((file) => {
    const findings = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(findings)) fail(`${file} is not a findings array`);
    return findings.flatMap((finding) => finding.checklist || []);
  }));
  const lines = fs.readFileSync(flags.checklist, 'utf8').split('\n');
  const rows = checklistRows(lines);
  const hit = rows.filter((row) => cited.has(row.id));
  const stale = hit.filter((row) => row.lastHit !== sprint);
  stale.forEach((row) => {
    lines[row.index] = lines[row.index].replace(CHECKLIST_LAST_CELL, (_, open, before, after, close, tail) => `${open}${before}${sprint}${after}${close}${tail}`);
  });
  if (stale.length > 0) fs.writeFileSync(flags.checklist, lines.join('\n'), 'utf8');
  const lastHitOf = (row) => (cited.has(row.id) ? current : sprintOrdinal(row.lastHit) ?? sprintOrdinal(row.source));
  const candidates = rows.filter((row) => row.severity !== 'critical' && lastHitOf(row) !== null && current - lastHitOf(row) >= 3);
  return { hit: hit.map((row) => row.id), candidates: candidates.map((row) => row.id) };
}

/** A file's text at a git ref, or null when the ref holds no such path. */
function gitShow(ref, file) {
  const result = spawnSync('git', ['show', `${ref}:${file}`], { encoding: 'utf8', maxBuffer: Infinity, windowsHide: true });
  return result.status === 0 ? result.stdout : null;
}

/** The commit `--base-ref` names, null when the flag is absent; an unresolvable ref fails. */
function verifiedBaseRef(flags) {
  if (flags['base-ref'] === undefined) return null;
  const ref = gitRef(flags['base-ref'], '--base-ref');
  if (spawnSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], { windowsHide: true }).status !== 0) fail(`--base-ref ${ref} names no commit`);
  return ref;
}

function readFileList(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (text.includes('\0')) return text.split('\0').filter(Boolean);
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

/** Where an iteration directory keeps its snapshot copy of a draft: the draft's path mirrored under `snapshot/`, an absolute path with its root dropped; a path climbing out with `..` fails, so a copy never lands outside the snapshot. */
function snapshotCopyPath(iterationDir, file) {
  const normalized = path.normalize(file);
  const relative = path.isAbsolute(normalized) ? path.relative(path.parse(normalized).root, normalized) : normalized;
  if (relative === '..' || relative.startsWith(`..${path.sep}`)) fail(`draft path must not climb out of its tree: ${file}`);
  return path.join(iterationDir, 'snapshot', relative);
}

function validateSnapshotRoot(dir, flag) {
  if (dir !== undefined && path.basename(path.resolve(dir)).toLowerCase() === 'snapshot') fail(`${flag} must name the iteration directory containing snapshot/, not snapshot/ itself`);
}

/** Copies each draft under the `snapshot/` directory of design-review iteration dir `out`, so the next iteration can diff against it, and returns the drafts whose content differs from their copy under the `previous` iteration dir; a missing copy counts as changed, so a missing snapshot widens scope rather than dropping a draft. */
function draftSnapshot(files, out, previous) {
  validateSnapshotRoot(out, '--out');
  validateSnapshotRoot(previous, '--previous');
  const changed = files.filter((file) => {
    const before = previous === undefined ? null : snapshotCopyPath(previous, file);
    return before === null || !fs.existsSync(before) || !fs.readFileSync(before).equals(fs.readFileSync(file));
  });
  files.forEach((file) => {
    const copy = snapshotCopyPath(out, file);
    fs.mkdirSync(path.dirname(copy), { recursive: true });
    fs.copyFileSync(file, copy);
  });
  return changed;
}

/** Added lines of a zero-context unified diff as `{file, line, text}`, each at its line number in the new file. */
function addedLines(diff) {
  const added = [];
  let file = null;
  let line = 0;
  let inHunk = false;
  diff.split('\n').forEach((text) => {
    if (text.startsWith('diff --git ')) inHunk = false;
    else if (!inHunk && text.startsWith('+++ ')) file = text.slice(4).replace(/\t.*$/, '');
    else if (text.startsWith('@@')) {
      inHunk = true;
      line = Number(/\+(\d+)/.exec(text)[1]);
    } else if (inHunk && text.startsWith('+')) {
      added.push({ file, line, text: text.slice(1) });
      line += 1;
    }
  });
  return added;
}

/** Work-history violations among the added lines of a staged agent-memory diff and the names of its newly added files, as `{path, line, token}`; `line` is null for a file name, whose `_` separators count as word breaks so `project_<ordinal>-topic.md` is caught. */
function memoryViolations(diff, names) {
  const scanned = names.map((name) => ({ file: name, line: null, text: name.replace(/_/g, ' ') })).concat(addedLines(diff));
  return scanned.flatMap(({ file, line, text }) => memoryTokens(text).map((token) => ({ path: file, line, token })));
}

function memoryTokens(text) {
  return MEMORY_HISTORY_PATTERNS.map((pattern) => pattern.exec(text)).filter(Boolean).map((match) => match[0]);
}

function reviewMemoryHits(reviewer) {
  if (![...INTERNAL_REVIEWERS, EXTERNAL_REVIEWER].includes(reviewer)) fail('--reviewer must be a review key');
  const root = require('./sync.js').findRepoRoot(process.cwd());
  const owner = reviewer === EXTERNAL_REVIEWER ? 'asd-external-review' : `asd-reviewer-${reviewer}`;
  const directory = `.claude/agent-memory/${owner}`;
  for (const folder of ['.claude', '.claude/agent-memory', directory]) {
    if (!fs.lstatSync(path.join(root, folder), { throwIfNoEntry: false })?.isDirectory()) return [];
  }
  const hits = [];
  const scan = (file, line, text) => {
    for (const token of memoryTokens(text)) hits.push({ path: file, line, token, id: fingerprint([file, line === null, text, token]) });
  };
  const visit = (folder) => {
    for (const entry of fs.readdirSync(path.join(root, folder), { withFileTypes: true })) {
      const file = `${folder}/${entry.name}`;
      if (entry.isDirectory()) visit(file);
      if (!entry.isFile()) continue;
      scan(file, null, file.replace(/_/g, ' '));
      fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/).forEach((line, i) => scan(file, i + 1, line));
    }
  };
  visit(directory);
  return hits;
}

function checkReviewMemory(reviewer, baselinePath) {
  const baseline = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  if (!baseline || baseline.reviewer !== reviewer || !Array.isArray(baseline.hits) || baseline.hits.some((id) => typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id))) fail('review memory baseline invalid');
  const prior = new Map();
  for (const id of baseline.hits) prior.set(id, (prior.get(id) || 0) + 1);
  const added = [];
  for (const { id, ...hit } of reviewMemoryHits(reviewer)) {
    const count = prior.get(id) || 0;
    if (count > 0) prior.set(id, count - 1);
    else added.push(hit);
  }
  if (added.length > 0) fail(`review memory check failed: ${JSON.stringify(added)}`);
}

function pathCoversFile(target, file) {
  return target === '' || file === target || file.startsWith(`${target}/`);
}

/** Runs the work-history check over the staged agent-memory changes, only those under `paths` (normalized repo-relative paths) when any are given. */
function memoryCheck(flags, paths = []) {
  if (Object.keys(flags).length > 0) fail('memory-check takes no flags');
  const diff = runGit(['diff', '--cached', '-U0', '--no-color', '--no-ext-diff', '--no-prefix', '--', AGENT_MEMORY_PATHSPEC]);
  const names = runGit(['diff', '--cached', '--name-only', '-z', '--diff-filter=ACR', '--', AGENT_MEMORY_PATHSPEC]).split('\0').filter(Boolean);
  const isNamed = (violation) => paths.length === 0 || paths.some((target) => pathCoversFile(target, violation.path));
  return memoryViolations(diff, names).filter(isNamed);
}

/** The `ASD-Task:` lines of a commit message lying outside its last paragraph (the text after the last blank line), trailing blank lines ignored. A message with no blank line is all subject paragraph, so a trailer glued to the subject is misplaced. */
function misplacedTrailers(message) {
  const lines = message.replace(/\r\n?/g, '\n').replace(/\s+$/, '').split('\n');
  let lastParagraph = lines.length;
  while (lastParagraph > 0 && lines[lastParagraph - 1].trim() !== '') lastParagraph -= 1;
  return lines.slice(0, lastParagraph === 0 ? lines.length : lastParagraph).filter((line) => /^ASD-Task:/.test(line));
}

/** The author name an AI `Co-authored-by:` identity starts with. */
const AI_COAUTHOR_NAME = /^(?:openai\s+)?(?:claude|codex)\b/i;
/** The addresses the Claude and Codex co-author trailers carry. */
const AI_COAUTHOR_ADDRESSES = ['noreply@anthropic.com', 'noreply@openai.com'];

/** The `Co-authored-by:` lines of a commit message whose parsed identity is Claude or Codex, by author name or known bot address; the key is matched case-insensitively and a human whose address merely contains the word passes. */
function aiCoAuthorTrailers(message) {
  return message.split(/\r?\n/).filter((line) => {
    const identity = /^co-authored-by:\s*([^<]*?)\s*(?:<([^>]*)>)?\s*$/i.exec(line);
    return identity !== null && (AI_COAUTHOR_NAME.test(identity[1]) || AI_COAUTHOR_ADDRESSES.includes((identity[2] || '').toLowerCase()));
  });
}

/** Checks literal named targets without exposing file contents. Rename sides are separate records, and an ignored file can reappear at a staged deletion. */
function commitPathErrors(paths, named) {
  if (paths.length === 0) return [];
  const records = runGit(['--no-optional-locks', '--literal-pathspecs', 'status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all', '--ignored=traditional', '--ignore-submodules=none', '--', ...paths]).split('\0').filter(Boolean);
  const staged = new Set(records.filter((record) => /^[MADT]/.test(record)).map((record) => record.slice(3)));
  const unstaged = records.filter((record) => record[1] !== ' ' && (record[0] !== '!' || staged.has(record.slice(3)))).map((record) => record.slice(3));
  const stagedFiles = [...staged];
  return named.flatMap((target, index) => {
    const hasUnstaged = unstaged.some((file) => pathCoversFile(target, file));
    const missingStaged = !stagedFiles.some((file) => pathCoversFile(target, file));
    return hasUnstaged || missingStaged ? [{ path: paths[index], unstaged: hasUnstaged, missing_staged: missingStaged }] : [];
  });
}

/** Reports header length, named path errors and memory hits. A message file also checks trailer placement and AI attribution. */
function commitCheck(flags, paths) {
  const unknown = Object.keys(flags).filter((name) => name !== 'subject' && name !== 'message-file');
  const given = ['subject', 'message-file'].filter((name) => name in flags);
  if (unknown.length > 0 || given.length !== 1 || flags[given[0]] === '') fail('commit-check takes --subject "<header>" or --message-file <path>, exactly one [-- <paths...>]');
  const message = given[0] === 'subject' ? null : fs.readFileSync(flags['message-file'], 'utf8');
  const header = message === null ? flags.subject : message.split(/\r?\n/)[0];
  const headerLength = Array.from(header).length;
  const named = paths.map((file) => path.relative('.', path.resolve(file)).split(path.sep).join('/'));
  const pathErrors = commitPathErrors(paths, named);
  const memory = memoryCheck({}, named);
  const report = { ok: headerLength <= COMMIT_HEADER_MAX && pathErrors.length === 0 && memory.length === 0, header: { length: headerLength, max: COMMIT_HEADER_MAX }, memory };
  if (pathErrors.length > 0) report.path_errors = pathErrors;
  if (message === null) return report;
  const misplaced = misplacedTrailers(message);
  const withMisplaced = { ...report, ok: report.ok && misplaced.length === 0, misplaced };
  if (aiAttribution(process.cwd()) !== 'disabled') return withMisplaced;
  const aiTrailers = aiCoAuthorTrailers(message);
  return { ...withMisplaced, ok: withMisplaced.ok && aiTrailers.length === 0, ai_attribution: aiTrailers };
}

/** `git.ai_attribution` of the repo containing `startDir`. */
function aiAttribution(startDir) {
  const sync = require('./sync.js');
  return sync.readAiAttribution(sync.findRepoRoot(startDir));
}

/** Claude Code project settings files the attribution check cleans, never the user-level file. */
const ATTRIBUTION_SETTINGS_FILES = ['.claude/settings.json', '.claude/settings.local.json'];
/** The one settings file whose `attribution` value sync owns, so the only one the check inserts it into and records. */
const OWNED_ATTRIBUTION_FILE = ATTRIBUTION_SETTINGS_FILES[0];
/** The top-level keys the attribution check may change. */
const ATTRIBUTION_KEYS = ['attribution', 'includeCoAuthoredBy'];
/** The attribution check's one line for a Codex view, whose attribution has no local key. */
const CODEX_ATTRIBUTION_HINT = 'codex: attribution is the ChatGPT workspace setting commit_attribution_enabled, switch it off there';

/** Turns every re-enabling entry of parsed Claude Code settings off in place, returning one report fragment per entry: a non-empty `attribution.commit`/`attribution.pr` becomes `""`, `includeCoAuthoredBy: true` becomes `false`. Reset rather than deleted, because an absent key leaves Claude Code's default attribution on. */
function disableAttribution(settings) {
  const attribution = settings.attribution;
  const hasParts = attribution !== null && typeof attribution === 'object' && !Array.isArray(attribution);
  const fixes = (hasParts ? ['commit', 'pr'] : []).filter((part) => Object.hasOwn(attribution, part) && attribution[part] !== '').map((part) => {
    attribution[part] = '';
    return `attribution.${part} reset to ""`;
  });
  if (settings.includeCoAuthoredBy === true) {
    settings.includeCoAuthoredBy = false;
    fixes.push('includeCoAuthoredBy set to false');
  }
  return fixes;
}

/** Sets `settings.attribution` to the value sync owns when it holds anything else - missing, not an object, or other members - returning its one report fragment, none when it already is that value. */
function ownAttribution(settings) {
  const sync = require('./sync.js');
  if (sync.stableStringify(settings.attribution) === sync.stableStringify(sync.ATTRIBUTION_OFF)) return [];
  const verb = Object.hasOwn(settings, 'attribution') ? 'replaced by' : 'set to';
  settings.attribution = { ...sync.ATTRIBUTION_OFF };
  return [`attribution ${verb} ${JSON.stringify(sync.ATTRIBUTION_OFF)}`];
}

/** Writes `content` at offset 0 of `fd` and cuts the file to `length`; a short write throws. */
function writeFromStart(fd, content, length) {
  if (fs.writeSync(fd, content, 0, content.length, 0) !== content.length) throw new Error('short write');
  fs.ftruncateSync(fd, length);
}

/** Writes `text` over `file` through one descriptor without truncating first, shorter text padded with spaces to the old length until the final cut, and returns null, or the warning of a failed write: the original `bytes` are then written back through the same descriptor, and the file is reported untouched only when that restore succeeded. The descriptor is always closed; a close error after the write changes nothing. ponytail: one in-place write keeps the file's mode, ACL and owner and is never empty; only an OS crash or power loss during that write can still leave it damaged. */
function rewriteInPlace(file, relative, text, bytes) {
  const next = Buffer.from(text, 'utf8');
  const padded = Buffer.concat([next, Buffer.alloc(Math.max(0, bytes.length - next.length), 0x20)]);
  let fd = null;
  try {
    fd = fs.openSync(file, 'r+');
    writeFromStart(fd, padded, next.length);
    return null;
  } catch (error) {
    try {
      if (fd !== null) writeFromStart(fd, bytes, bytes.length);
    } catch (_) {
      return `runtime: ${relative} could not be rewritten (${error.message}) and may be damaged; restore it from git`;
    }
    return `runtime: ${relative} could not be rewritten (${error.message}), left untouched`;
  } finally {
    if (fd !== null) closeQuietly(fd);
  }
}

/** Closes `fd`, a close error never thrown: the data it carried is already written or restored. */
function closeQuietly(fd) {
  try {
    fs.closeSync(fd);
  } catch (_) {
    return;
  }
}

/** Cleans one settings file and returns `{lines, warning}`: a report line per fix, or a warning when the file or its `.claude` directory is a symlink or junction, the file cannot be read, is not a JSON object, or cannot be rewritten, which is then left untouched. `OWNED_ATTRIBUTION_FILE` also gets the owned `attribution` value inserted or put in place of another, recorded in the sync state through `recordOwnedKeys` so a later `enabled` releases it, the ledger then named by a line of its own; a record that cannot be saved, a symlinked ledger included, is a warning beside the lines. Only the keys a fix changes are spliced into the file, every other byte staying. A file needing no fix, or absent, is not rewritten. */
function cleanSettingsFile(repoRoot, relative) {
  const sync = require('./sync.js');
  const file = path.join(repoRoot, relative);
  if (!fs.existsSync(file)) return { lines: [], warning: null };
  if (sync.isSymlink(file) || sync.isSymlink(path.dirname(file))) return { lines: [], warning: `runtime: ${relative} or its directory is a symlink or junction, left untouched` };
  let bytes;
  try {
    bytes = fs.readFileSync(file);
  } catch (error) {
    return { lines: [], warning: `runtime: ${relative} could not be read (${error.message}), left untouched` };
  }
  const raw = bytes.toString('utf8');
  const bom = raw.startsWith('﻿') ? '﻿' : '';
  let settings;
  try {
    settings = JSON.parse(raw.slice(bom.length));
  } catch (error) {
    return { lines: [], warning: `runtime: ${relative} is not valid JSON, left untouched (${error.message})` };
  }
  if (settings === null || typeof settings !== 'object' || Array.isArray(settings)) return { lines: [], warning: `runtime: ${relative} is not a JSON object, left untouched` };
  const original = JSON.parse(raw.slice(bom.length));
  const fixes = disableAttribution(settings).concat(relative === OWNED_ATTRIBUTION_FILE ? ownAttribution(settings) : []);
  if (fixes.length === 0) return { lines: [], warning: null };
  const changed = ATTRIBUTION_KEYS.filter((key) => sync.stableStringify(settings[key]) !== sync.stableStringify(original[key]));
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const spliced = changed.reduce((text, key) => sync.spliceTopLevelKey(text, key, settings[key]), raw).replace(/\r?\n/g, eol);
  const failure = rewriteInPlace(file, relative, spliced, bytes);
  if (failure !== null) return { lines: [], warning: failure };
  const lines = fixes.map((fix) => `attribution: ${relative}: ${fix}`);
  if (relative !== OWNED_ATTRIBUTION_FILE || !changed.includes('attribution')) return { lines, warning: null };
  try {
    const isSaved = sync.recordOwnedKeys(repoRoot, relative, original, { attribution: sync.ATTRIBUTION_OFF });
    return { lines: isSaved ? lines.concat(`attribution: .asd/sync-state.json: recorded the owned attribution of ${relative}`) : lines, warning: null };
  } catch (error) {
    return { lines, warning: `runtime: ${relative} was fixed but its record in .asd/sync-state.json could not be saved (${error.message}), run /asd-sync` };
  }
}

/** The sprint-start attribution check for the repo at `repoRoot`: nothing unless `git.ai_attribution` is `disabled`, else the Claude Code settings fixes (only when `.claude/` exists, files in `ATTRIBUTION_SETTINGS_FILES` order) and the Codex hint (only when `.codex/` exists), as `{lines, warnings}`. A file in `skipped` (one the user has uncommitted changes in) is left untouched with a warning, the others still processed. */
function attributionCheck(repoRoot, skipped = []) {
  const sync = require('./sync.js');
  if (sync.readAiAttribution(repoRoot) !== 'disabled') return { lines: [], warnings: [] };
  const clean = (relative) => (skipped.includes(relative)
    ? { lines: [], warning: `runtime: ${relative} has uncommitted changes, left untouched: commit or revert it` }
    : cleanSettingsFile(repoRoot, relative));
  const cleaned = fs.existsSync(path.join(repoRoot, '.claude')) ? ATTRIBUTION_SETTINGS_FILES.map(clean) : [];
  const hint = fs.existsSync(path.join(repoRoot, '.codex')) ? [CODEX_ATTRIBUTION_HINT] : [];
  return { lines: cleaned.flatMap((entry) => entry.lines).concat(hint), warnings: cleaned.map((entry) => entry.warning).filter(Boolean) };
}

/** Runs `attribution-check [-- <settings file>...]` from the repo root containing the working directory: the files after `--` are skipped; one stdout line per fix or hint, warnings on stderr, exit 0. */
function attributionCheckCommand(args) {
  const skipped = args.slice(1);
  if ((args.length > 0 && args[0] !== '--') || skipped.some((file) => !ATTRIBUTION_SETTINGS_FILES.includes(file))) fail(`attribution-check takes no flags, only -- followed by ${ATTRIBUTION_SETTINGS_FILES.join(' ')}`);
  const { lines, warnings } = attributionCheck(require('./sync.js').findRepoRoot(process.cwd()), skipped);
  warnings.forEach((warning) => process.stderr.write(`${warning}\n`));
  lines.forEach((line) => process.stdout.write(`${line}\n`));
  return 0;
}

/** Runs `commit-check`: one of `--subject`/`--message-file`, then the named paths after `--`; prints the report as JSON and exits 1 when it is not ok. */
function commitCheckCommand(args) {
  const split = args.indexOf('--');
  const report = commitCheck(parseFlagArgs(split === -1 ? args : args.slice(0, split)), split === -1 ? [] : args.slice(split + 1));
  process.stdout.write(JSON.stringify(report) + '\n');
  return report.ok ? 0 : 1;
}

/** The entries `{file, added, deleted}` of `git diff --numstat -z -M` output, a rename keyed by its destination path and a binary file's counts both null. */
function numstatEntries(output) {
  const tokens = output.split('\0');
  const entries = [];
  let at = 0;
  while (at < tokens.length - 1) {
    const entry = /^(-|\d+)\t(-|\d+)\t([\s\S]*)$/.exec(tokens[at]);
    if (!entry) fail(`numstat entry malformed: ${tokens[at]}`);
    const [, added, deleted, file] = entry;
    const isRename = file === '';
    entries.push({ file: isRename ? tokens[at + 2] : file, added: added === '-' ? null : Number(added), deleted: deleted === '-' ? null : Number(deleted) });
    at += isRename ? 3 : 1;
  }
  return entries;
}

/** Sums added plus deleted lines of `git diff --numstat -z -M` output over the listed paths, a rename counted at its destination; a binary file and a pure rename (0 and 0) add nothing, and a path in `discounts` (path to lines) counts only what its collapse leaves. */
function numstatLines(output, files, discounts = new Map()) {
  const listed = new Set(stringArray(files, 'files'));
  return numstatEntries(output).filter((entry) => entry.added !== null && listed.has(entry.file)).reduce((lines, entry) => lines + entry.added + entry.deleted - (discounts.get(entry.file) || 0), 0);
}

/** Review waves a scope of `files` files, `lines` changed lines and `bytes` of diff needs: the most of one per WAVE_THRESHOLD_LINES, WAVE_THRESHOLD_FILES and WAVE_THRESHOLD_BYTES begun, at least one, at most MAX_REVIEW_WAVES and never more than `files`, so every wave can hold a file. */
function reviewWaveCount(lines, files, bytes = 0) {
  if (!Number.isInteger(lines) || lines < 0) fail('lines must be a non-negative integer');
  if (!Number.isInteger(files) || files < 0) fail('files must be a non-negative integer');
  if (!Number.isInteger(bytes) || bytes < 0) fail('bytes must be a non-negative integer');
  const needed = Math.max(Math.ceil(lines / WAVE_THRESHOLD_LINES), Math.ceil(files / WAVE_THRESHOLD_FILES), Math.ceil(bytes / WAVE_THRESHOLD_BYTES));
  return Math.min(MAX_REVIEW_WAVES, Math.max(1, files), Math.max(1, needed));
}

/** Accepts a review-wave division only as exactly `count` file lists, disjoint and together equal to the scope, so every scope file is reviewed in exactly one wave; a list may be empty only when the scope is, as the one wave `[[]]`. */
function validateWaveDivision(division, scope, count) {
  if (!Array.isArray(division) || division.length !== count) fail(`division must hold exactly ${count} waves`);
  const inScope = new Set(scope);
  const placed = new Set();
  division.forEach((wave, index) => {
    if (stringArray(wave, `division wave ${index + 1}`).length === 0 && inScope.size > 0) fail(`division wave ${index + 1} is empty`);
    wave.forEach((file) => {
      if (placed.has(file)) fail(`division places a file twice: ${file}`);
      placed.add(file);
    });
  });
  const outside = [...placed].find((file) => !inScope.has(file));
  if (outside !== undefined) fail(`division file outside the scope: ${outside}`);
  const unplaced = [...inScope].find((file) => !placed.has(file));
  if (unplaced !== undefined) fail(`scope file in no wave: ${unplaced}`);
  return division;
}

/** Runs git without a shell, returning its stdout, or streaming it into an open file descriptor so a large patch never hits a buffer cap; `okStatuses` admits git's documented non-error exits, such as `--no-index` reporting a difference with 1. */
function runGit(args, outFd, okStatuses = [0]) {
  const result = spawnSync('git', args, { encoding: 'utf8', maxBuffer: Infinity, stdio: ['ignore', outFd === undefined ? 'pipe' : outFd, 'pipe'], windowsHide: true });
  if (result.error || !okStatuses.includes(result.status)) fail(`git ${args.join(' ')} failed: ${result.error ? result.error.message : result.stderr.trim()}`);
  return result.stdout;
}

function gitRef(value, name) {
  if (typeof value !== 'string' || !/^[^-\s]\S*$/.test(value)) fail(`${name} <sha> required`);
  return value;
}

/** Every rename in the range, destination to source; `pure` only when git reports the identical blob and mode on both sides, so the rename is behaviour-neutral by proof, never by assertion. */
function rangeRenames(base, head) {
  const tokens = runGit(['diff', '--raw', '-z', '-M', '--no-abbrev', `${base}...${head}`]).split('\0');
  const renames = new Map();
  let at = 0;
  while (at < tokens.length - 1) {
    const [srcMode, dstMode, srcBlob, dstBlob, status] = tokens[at].slice(1).split(' ');
    if (status.startsWith('R')) renames.set(tokens[at + 2], { source: tokens[at + 1], pure: srcBlob === dstBlob && srcMode === dstMode });
    at += /^[RC]/.test(status) ? 3 : 2;
  }
  return renames;
}

/** Command-line budget of one git invocation: Windows caps it at 32,767 characters and Node's argument quoting can double one, so each argument counts `2 × length + 3`, kept under 32,000. */
const GIT_ARGS_BUDGET = 32000;

/** Patch pathspec units for files one range diffs, a rename paired with its source so the patch shows a rename rather than an add; a unit is never split across invocations. */
function patchUnits(files, renames) {
  return files.map((file) => (renames.has(file) ? [renames.get(file).source, file] : [file]));
}

/** An impl-review manifest's commit ranges: `--base...--head` for the scope, and `--full-base...--head` for `--full-files`, whose entries join the list and take that wider range even when also in the scope. Null without `--base/--head`. */
function manifestRanges(flags) {
  const hasRange = flags.base !== undefined || flags.head !== undefined;
  const hasFull = flags['full-files'] !== undefined || flags['full-base'] !== undefined;
  if (hasRange && flags.phase !== 'impl-review') fail('--base/--head apply to impl-review only');
  if (hasFull && !hasRange && (flags.snapshot === undefined || flags['full-base'] !== undefined)) fail('--full-files/--full-base need --base/--head; in design-review --full-files needs --snapshot and takes no --full-base');
  if (!hasRange) return null;
  const head = gitRef(flags.head, '--head');
  const base = gitRef(flags.base, '--base');
  const scopeRange = { base, head, renames: rangeRenames(base, head) };
  if (!hasFull) return { scope: scopeRange, full: null, fullFiles: new Set() };
  if (typeof flags['full-files'] !== 'string') fail('--full-files <path> required with --full-base');
  const fullBase = gitRef(flags['full-base'], '--full-base');
  return { scope: scopeRange, full: { base: fullBase, head, renames: rangeRenames(fullBase, head) }, fullFiles: new Set(readFileList(flags['full-files'])) };
}

/** A design-review manifest's snapshot diff source: the previous iteration dir, and the `--full-files` drafts left out of the diff so each is read whole. Null without `--snapshot`. */
function snapshotSource(flags) {
  if (flags.snapshot === undefined) return null;
  if (flags.phase !== 'design-review') fail('--snapshot applies to design-review only');
  return { dir: flags.snapshot, whole: new Set(flags['full-files'] === undefined ? [] : readFileList(flags['full-files'])) };
}

/** The range a listed file's patch hunks come from; a file on neither list, such as an appended test-plan path, takes the manifest range. */
function rangeOf(ranges, file) {
  return ranges.full !== null && ranges.fullFiles.has(file) ? ranges.full : ranges.scope;
}

/** Listed files each range renames with identical content and mode. */
function pureRenames(ranges, files) {
  if (ranges === null) return [];
  return files.filter((file) => {
    const rename = rangeOf(ranges, file).renames.get(file);
    return rename !== undefined && rename.pure;
  });
}

/** Git invocations writing one patch for `files`, each file's hunks over its own range; a range's path units split, in list order, into consecutive invocations within `GIT_ARGS_BUDGET`, a single unit always fitting. */
function rangePatchInvocations(ranges, files) {
  const cost = (arg) => 2 * arg.length + 3;
  return [ranges.scope, ranges.full].filter((range) => range !== null).flatMap((range) => {
    const fixed = ['--literal-pathspecs', 'diff', '-M', '--no-color', '--no-ext-diff', '--no-textconv', `${range.base}...${range.head}`, '--'];
    const fixedCost = fixed.reduce((sum, arg) => sum + cost(arg), 0);
    const chunks = [];
    let used = Infinity;
    patchUnits(files.filter((file) => rangeOf(ranges, file) === range), range.renames).forEach((unit) => {
      const unitCost = unit.reduce((sum, arg) => sum + cost(arg), 0);
      if (used + unitCost > GIT_ARGS_BUDGET) {
        chunks.push([]);
        used = fixedCost;
      }
      chunks[chunks.length - 1].push(...unit);
      used += unitCost;
    });
    return chunks.map((paths) => ({ args: [...fixed, ...paths] }));
  });
}

/** Diffs each draft against its previous snapshot copy, using an addition patch when the copy is absent. */
function snapshotPatchInvocations(previousDir, files) {
  return files.map((file) => {
    const copy = snapshotCopyPath(previousDir, file);
    const before = fs.existsSync(copy) ? copy : '/dev/null';
    return { args: ['diff', '--no-index', '--no-color', '--no-ext-diff', '--no-textconv', '--', before, file], okStatuses: [0, 1] };
  });
}

/** Streams each git invocation's stdout, in order, into one freshly written file. */
function writeGitOutput(file, invocations) {
  const fd = fs.openSync(file, 'w');
  try {
    invocations.forEach((invocation) => runGit(invocation.args, fd, invocation.okStatuses));
  } finally {
    fs.closeSync(fd);
  }
}

/** Writes the diff of a manifest's file list into `dir` and returns its path: over the commit ranges in impl-review, against the previous snapshot in design-review, minus the drafts it leaves whole; null when there is nothing to diff against, as in design-review iteration 1. Named by the fingerprint of the git invocations producing it, so manifests sharing a list and range share one file; rewritten on every call, since those invocations name refs and paths rather than content and a reused directory may hold an older file under the same name, and renamed into place so it is never seen half-written. */
function writeManifestDiff(dir, files, ranges, snapshot, renameMap = null) {
  if (ranges === null && snapshot === null) return null;
  const invocations = ranges !== null ? rangePatchInvocations(ranges, files) : snapshotPatchInvocations(snapshot.dir, files.filter((file) => !snapshot.whole.has(file)));
  const diff = path.join(dir, `${fingerprint(renameMap === null ? invocations : { invocations, renameMap }).slice(0, 16)}.diff`);
  const partial = `${diff}.${process.pid}.tmp`;
  try {
    if (ranges === null) {
      writeGitOutput(partial, invocations);
      if (invocations.length > 0 && fs.statSync(partial).size === 0) fail('snapshot diff is empty for the requested drafts');
    } else fs.writeFileSync(partial, collapsedPatch(invocations, renameMap).text);
    fs.renameSync(partial, diff);
  } finally {
    fs.rmSync(partial, { force: true });
  }
  return diff;
}

/** Reads a rename map: a JSON object of old text to new text, each key a non-empty literal substring a plan's rename replaced everywhere; null when no file is given. */
function readRenameMap(file) {
  if (file === undefined) return null;
  const map = JSON.parse(fs.readFileSync(file, 'utf8'));
  const isMap = map !== null && typeof map === 'object' && !Array.isArray(map) && Object.keys(map).length > 0;
  if (!isMap || !Object.entries(map).every(([old, now]) => old !== '' && typeof now === 'string')) fail('--rename-map must be a JSON object of non-empty old text to new text strings');
  return map;
}

/** A function applying every rename-map substitution to a line at once, longest key first, so one entry's output is never rewritten by another. */
function substituter(map) {
  const pattern = new RegExp(Object.keys(map).sort((a, b) => b.length - a.length).map((key) => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
  return (line) => line.replace(pattern, (match) => map[match]);
}

/** Substituted line count of a hunk that only applies the substitutions, else 0: each run of changed lines between context lines must be its removed lines mapped equal to its added lines, with equal end-of-file markers, so a moved or edited line never qualifies. */
function substitutedLines(hunk, substitute) {
  let removed = [];
  let added = [];
  let markers = [0, 0];
  let side = null;
  let count = 0;
  let isPure = true;
  const flush = () => {
    isPure = isPure && removed.length === added.length && markers[0] === markers[1] && removed.every((line, i) => substitute(line) === added[i]);
    count += removed.filter((line) => substitute(line) !== line).length;
    [removed, added, markers] = [[], [], [0, 0]];
  };
  hunk.split('\n').slice(1).forEach((line) => {
    if (line.startsWith('-')) [side, removed] = [0, [...removed, line.slice(1)]];
    else if (line.startsWith('+')) [side, added] = [1, [...added, line.slice(1)]];
    else if (line.startsWith('\\')) markers[side === null ? 0 : side] += 1;
    else flush();
  });
  flush();
  return isPure ? count : 0;
}

const GIT_PATH_ESCAPES = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13, '"': 34, '\\': 92 };

/** A patch-header path decoded to the literal repo path numstat `-z` prints: a C-quoted one (`"b/\303\251.js"`) unescaped, octal escapes as UTF-8 bytes; a bare one as is. */
function gitPath(text) {
  if (!text.startsWith('"')) return text;
  const bytes = [];
  for (const [, escape, plain] of text.slice(1, -1).matchAll(/\\([0-7]{3}|.)|([^\\]+)/g)) {
    if (plain !== undefined) bytes.push(...Buffer.from(plain, 'utf8'));
    else bytes.push(escape.length === 3 ? parseInt(escape, 8) : GIT_PATH_ESCAPES[escape]);
  }
  return Buffer.from(bytes).toString('utf8');
}

/** The literal repo path a patch section names: its rename target or `+++` path, else for a deletion the `b/` half of its `diff --git` line. */
function sectionPath(head) {
  const renamed = /^rename to (.*)$/m.exec(head);
  if (renamed !== null) return gitPath(renamed[1]);
  const plus = /^\+\+\+ (.*?)\t?$/m.exec(head);
  if (plus !== null && plus[1] !== '/dev/null') return gitPath(plus[1]).slice(2);
  const pair = head.split('\n', 1)[0].slice('diff --git '.length);
  return gitPath(pair.slice((pair.length + 1) / 2)).slice(2);
}

/** Replaces each whole-file deletion in a git patch with `# collapsed: <path>: deleted, <N> lines`, and with a `substitute` each hunk only applying the rename map with one `# collapsed: <path>: <K> rename-map substitutions` line per file (a fully collapsed file keeping its mode and rename header lines); `discounts` maps each such file to the numstat lines (added plus deleted) it no longer contributes. */
function collapsePatch(patch, substitute) {
  const discounts = [];
  const text = patch.split(/^(?=diff --git )/m).map((section) => {
    if (!section.startsWith('diff --git ')) return section;
    const [head, ...hunks] = section.split(/^(?=@@ )/m);
    const removedLines = (parts) => parts.join('').split('\n').filter((line) => line.startsWith('-')).length;
    if (/^deleted file mode /m.test(head)) {
      discounts.push([sectionPath(head), removedLines(hunks)]);
      return `# collapsed: ${sectionPath(head)}: deleted, ${removedLines(hunks)} lines\n`;
    }
    const counts = substitute === null ? hunks.map(() => 0) : hunks.map((hunk) => substitutedLines(hunk, substitute));
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (total === 0) return section;
    discounts.push([sectionPath(head), 2 * total]);
    const kept = hunks.filter((hunk, i) => counts[i] === 0);
    const semantic = head.split('\n').filter((line) => /^(?:old mode|new mode|similarity index|rename from|rename to|copy from|copy to) /.test(line));
    const header = kept.length > 0 ? head + kept.join('') : semantic.length > 0 ? `${[head.split('\n', 1)[0], ...semantic].join('\n')}\n` : '';
    return `${header}# collapsed: ${sectionPath(head)}: ${total} rename-map substitutions\n`;
  }).join('');
  return { text, discounts };
}

/** Runs each patch invocation and collapses its output (`collapsePatch`) under `renameMap`; `discounts` is a Map of collapsed file to the numstat lines it no longer contributes. */
function collapsedPatch(invocations, renameMap) {
  const substitute = renameMap === null ? null : substituter(renameMap);
  const results = invocations.map((invocation) => collapsePatch(runGit(invocation.args), substitute));
  return { text: results.map((result) => result.text).join(''), discounts: new Map(results.flatMap((result) => result.discounts)) };
}

function positiveInteger(value, name) {
  if (typeof value !== 'string' || !/^0*[1-9]\d*$/.test(value)) fail(`${name} <n> must be a positive integer`);
  return Number(value);
}

function externalScopeFiles(flags, files) {
  const impl = flags.phase === 'impl-review';
  const windows = process.platform === 'win32';
  const asdExclusion = flags['self-hosting'] === true ? /^\.asd\/(?:project|sprints)(?:\/|$)/ : /^(?:\.asd|docs)(?:\/|$)/;
  return [...new Set(files.flatMap((file) => {
    const normalized = path.posix.normalize(windows ? file.replace(/\\/g, '/') : file);
    const absolute = windows ? path.win32.isAbsolute(file) : path.posix.isAbsolute(file);
    const ambiguous = windows && normalized.split('/').some((segment) => /[. ]$|:/.test(segment));
    if (impl && (normalized === '.' || normalized === '..' || normalized.startsWith('../') || absolute || normalized.includes('\0') || ambiguous)) fail(`invalid external scope path: ${file}`);
    const checked = windows ? normalized.toLowerCase() : normalized;
    if (/(?:^|\/)dist(?:\/|$)|(?:^|\/)design-system\.html$/.test(checked)) return [];
    if (impl && (asdExclusion.test(checked) || /^(?:\.claude\/(?:agents|skills|hooks)|\.codex\/(?:agents|hooks)|\.agents\/skills)(?:\/|$)/.test(checked))) return [];
    return [impl ? normalized : file];
  }))];
}

/** Writes External Review's scope manifest and its diff: the same explicit list and precomputed change content an internal reviewer gets, with no rubric and no ledger. */
function emitExternalScope(flags, files, ranges, snapshot, renameMap) {
  const isImplReview = flags.phase === 'impl-review';
  if (isImplReview && ranges === null) fail('--base/--head required for impl-review External Review');
  if (isImplReview !== (flags.wave !== undefined)) fail('--wave <k> is required for impl-review and applies to it only');
  if (ranges !== null) {
    ranges.fullFiles = new Set(externalScopeFiles(flags, [...ranges.fullFiles]));
    for (const range of [ranges.scope, ranges.full].filter(Boolean)) {
      range.renames = new Map([...range.renames].filter(([, { source }]) => externalScopeFiles(flags, [source]).includes(source)));
    }
  }
  const stem = path.join(flags.out, EXTERNAL_REVIEWER);
  const scoped = externalScopeFiles(flags, files);
  const scope = Object.assign(
    { phase: flags.phase, iteration: positiveInteger(flags.iteration, '--iteration') },
    isImplReview ? { wave: positiveInteger(flags.wave, '--wave') } : {},
    { files: scoped, diff: writeManifestDiff(flags.out, scoped, ranges, snapshot, renameMap) },
  );
  fs.writeFileSync(`${stem}.scope.json`, JSON.stringify(scope) + '\n', 'utf8');
  return scope.diff === null ? { scope: `${stem}.scope.json` } : { scope: `${stem}.scope.json`, diff: scope.diff };
}

/** Writes one internal reviewer's coverage manifest and its diff. */
function emitInternalManifest(flags, files, ranges, snapshot, renameMap) {
  if (flags.iteration !== undefined || flags.wave !== undefined) fail(`--iteration/--wave apply to --reviewer ${EXTERNAL_REVIEWER} only`);
  const customPaths = typeof flags['custom-rules'] === 'string' ? flags['custom-rules'].split(',') : [];
  const testPlan = typeof flags['test-plan'] === 'string' ? flags['test-plan'].split(',') : [];
  const reviewed = reviewerFiles(flags.phase, flags.reviewer, files, testPlan);
  const baseRef = verifiedBaseRef(flags);
  const rubricOf = (reviewer) => {
    if (baseRef === null) return fs.readFileSync(path.join(__dirname, 'agents', `asd-reviewer-${reviewer}.md`), 'utf8');
    const file = `.asd/agents/asd-reviewer-${reviewer}.md`;
    const text = gitShow(baseRef, file);
    return text === null ? fail(`${file} not found at ${baseRef}`) : text;
  };
  const checklist = typeof flags.checklist === 'string' && fs.existsSync(flags.checklist) ? checklistRows(fs.readFileSync(flags.checklist, 'utf8').split('\n')).filter((row) => triggerMatches(row.trigger, reviewed)) : [];
  const manifest = emitCoverageManifest({
    checklist: checklist.map(({ id, check, severity }) => ({ id, check, severity })),
    reviewer: flags.reviewer,
    phase: flags.phase,
    rubric: flags.reviewer === COMBINED_REVIEWER ? Object.fromEntries(COMBINED_RUBRICS.concat(COMBINED_REVIEWER).map((reviewer) => [reviewer, rubricOf(reviewer)])) : rubricOf(flags.reviewer),
    files: reviewed,
    scopeFiles: files,
    customRules: Object.fromEntries(customPaths.map((file) => [file, fs.readFileSync(file, 'utf8')])),
    selfHosting: flags['self-hosting'] === true,
    templates: templateNames(path.join(__dirname, 'templates')),
    pureRenames: pureRenames(ranges, reviewed),
  });
  const stem = path.join(flags.out, flags.reviewer);
  const diff = writeManifestDiff(flags.out, manifest.files, ranges, snapshot, renameMap);
  fs.writeFileSync(`${stem}.manifest.json`, JSON.stringify(manifest) + '\n', 'utf8');
  return diff === null ? { manifest: `${stem}.manifest.json`, digest: manifest.digest } : { manifest: `${stem}.manifest.json`, digest: manifest.digest, diff };
}

function emitManifestCommand(flags) {
  if (typeof flags.files !== 'string') fail('--files <path> required');
  if (!PHASES.includes(flags.phase)) fail('phase must be design-review or impl-review');
  const keys = reviewerKeys(flags.phase.replace(/-review$/, ''));
  if (!keys.includes(flags.reviewer)) fail(`--reviewer <name> required, one of ${keys.join(', ')}`);
  validateSnapshotRoot(flags.snapshot, '--snapshot');
  if (flags['scope-only'] === true) {
    if (flags.reviewer !== EXTERNAL_REVIEWER) fail(`--scope-only applies to --reviewer ${EXTERNAL_REVIEWER} only`);
    return { files: externalScopeFiles(flags, readFileList(flags.files).concat(flags['full-files'] === undefined ? [] : readFileList(flags['full-files']))) };
  }
  if (typeof flags.out !== 'string') fail('--out <dir> required');
  const snapshot = snapshotSource(flags);
  const ranges = manifestRanges(flags);
  const whole = ranges !== null ? ranges.fullFiles : snapshot !== null ? snapshot.whole : new Set();
  const files = [...new Set(readFileList(flags.files).concat([...whole]))];
  const renameMap = readRenameMap(flags['rename-map']);
  if (renameMap !== null && ranges === null) fail('--rename-map applies to impl-review with --base/--head only');
  return flags.reviewer === EXTERNAL_REVIEWER ? emitExternalScope(flags, files, ranges, snapshot, renameMap) : emitInternalManifest(flags, files, ranges, snapshot, renameMap);
}

/** Bytes of the collapsed patch a reviewer reads for `files` over `base...head`, a rename paired with its source so a move is not counted as an add, and the numstat lines each collapsed file no longer contributes; zero bytes for no files. */
function measurePatch(base, head, files, renameMap) {
  const ranges = { scope: { base, head, renames: rangeRenames(base, head) }, full: null, fullFiles: new Set() };
  const { text, discounts } = collapsedPatch(rangePatchInvocations(ranges, files), renameMap);
  return { bytes: Buffer.byteLength(text), discounts };
}

/** Measures the scope and, with `--division`, records it; `--single` fixes the wave count at 1 whatever the measure says, so a one-wave division over a scope above a threshold is accepted and the reported and recorded `waves` is 1. Without it the measured count rules. */
function reviewWavesCommand(flags) {
  if (typeof flags.files !== 'string') fail('--files <path> required');
  if ((flags.division === undefined) !== (flags.out === undefined)) fail('--division <json path> and --out <path> go together');
  const base = gitRef(flags.base, '--base');
  const head = gitRef(flags.head, '--head');
  const scope = readFileList(flags.files);
  const files = new Set(scope).size;
  const { bytes, discounts } = measurePatch(base, head, scope, readRenameMap(flags['rename-map']));
  const lines = numstatLines(runGit(['diff', '--numstat', '-z', '-M', `${base}...${head}`]), scope, discounts);
  const thresholds = { lines: WAVE_THRESHOLD_LINES, files: WAVE_THRESHOLD_FILES, bytes: WAVE_THRESHOLD_BYTES };
  const measured = { lines, files, bytes, thresholds, waves: flags.single === true ? 1 : reviewWaveCount(lines, files, bytes) };
  if (flags.division === undefined) return measured;
  const waves = validateWaveDivision(JSON.parse(fs.readFileSync(flags.division, 'utf8')), scope, measured.waves);
  fs.mkdirSync(path.dirname(flags.out), { recursive: true });
  fs.writeFileSync(flags.out, JSON.stringify({ base, head, lines, files, bytes, thresholds, waves }) + '\n', 'utf8');
  return measured;
}

/** Wave `k`'s list from a `waves.json` division, each path a later commit renamed mapped to its destination at `head` (renames over the division's `head...head`), so a file renamed after the division is reviewed under its current path. */
function waveFiles(division, k, head) {
  if (!division || typeof division !== 'object' || !Array.isArray(division.waves)) fail('waves.json must hold a waves array');
  if (k > division.waves.length) fail(`--wave ${k} exceeds the ${division.waves.length} waves of the division`);
  const moved = new Map([...rangeRenames(gitRef(division.head, 'waves.json head'), head)].map(([destination, rename]) => [rename.source, destination]));
  return stringArray(division.waves[k - 1], `wave ${k}`).map((file) => moved.get(file) || file);
}

/** Writes the wave's current paths and `--files` union, with `--nul` preserving paths for literal Git pathspecs. */
function waveFilesCommand(flags) {
  if (typeof flags.waves !== 'string' || typeof flags.out !== 'string') fail('--waves <path> and --out <path> required');
  const listed = waveFiles(JSON.parse(fs.readFileSync(flags.waves, 'utf8')), positiveInteger(flags.wave, '--wave'), gitRef(flags.head, '--head'));
  const files = [...new Set(listed.concat(typeof flags.files === 'string' ? readFileList(flags.files) : []))];
  const delimiter = flags.nul === true ? '\0' : '\n';
  fs.writeFileSync(flags.out, files.map((file) => file + delimiter).join(''), 'utf8');
  return { out: flags.out, files: files.length };
}

/** The git-ignored directory every helper file lives in, created on first use with a `.gitignore` of `*` so it ignores itself without a root `.gitignore` entry; returns its absolute path. */
function scratchDir() {
  const dir = path.join(__dirname, 'tmp');
  const ignore = path.join(dir, '.gitignore');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(ignore)) fs.writeFileSync(ignore, '*\n', 'utf8');
  return dir;
}

/** Moves the sprint's live decisions log to the next `decisions-log.NNN.md` segment and recreates it from the template, unless the phase does not change, both phases sit in the impl cycle, or the log holds no entry; reports what it did. */
function rotateDecisions(flags) {
  if (typeof flags.sprint !== 'string' || typeof flags.to !== 'string') fail('--sprint <sprint dir> and --to <phase> required');
  const from = JSON.parse(fs.readFileSync(path.join(flags.sprint, 'state.json'), 'utf8')).phase;
  const live = path.join(flags.sprint, 'decisions-log.md');
  const unchanged = { rotated: false, from, to: flags.to, segment: null };
  const withinCycle = IMPL_CYCLE.includes(from) && IMPL_CYCLE.includes(flags.to);
  if (from === flags.to || withinCycle || !DECISION_ENTRY.test(fs.readFileSync(live, 'utf8'))) return unchanged;
  const ordinals = fs.readdirSync(flags.sprint).map((name) => /^decisions-log\.(\d+)\.md$/.exec(name)).filter(Boolean).map((match) => Number(match[1]));
  const segment = path.join(flags.sprint, `decisions-log.${String(Math.max(0, ...ordinals) + 1).padStart(3, '0')}.md`);
  fs.renameSync(live, segment);
  fs.copyFileSync(path.join(__dirname, 'templates', 't_decisions-log.md'), live);
  return { ...unchanged, rotated: true, segment };
}

const VERDICT_VALUE = /^(?:APPROVE|CONCERNS|FAIL|APPROVE \(skipped: .+\))$/;

/** Parses `<key>=<value>[;<key>=<value>…]` into `[key, value]` pairs of the review node's reviewer keys; a value may itself hold `;`, a pair starts only at `;<key>=`. */
function parseVerdictPairs(text, keys) {
  const pairs = text.split(/;(?=[a-z]+=)/).map((part) => {
    const split = part.indexOf('=');
    if (split < 0) fail(`--verdict part has no key=value form: ${part}`);
    return [part.slice(0, split), part.slice(split + 1)];
  });
  pairs.forEach(([key, value]) => {
    if (!keys.includes(key)) fail(`--verdict key ${key} is not a reviewer key (${keys.join(', ')})`);
    if (!VERDICT_VALUE.test(value)) fail(`--verdict value for ${key} must be APPROVE, CONCERNS, FAIL or APPROVE (skipped: <reason>)`);
  });
  if (new Set(pairs.map(([key]) => key)).size !== pairs.length) fail('--verdict repeats a key');
  return pairs;
}

/** Renders a JSON value on one line in the `{ "k": v }` / `[ v ]` style the sprint state file uses for review nodes. */
function inlineJson(value) {
  if (Array.isArray(value)) return value.length === 0 ? '[]' : `[ ${value.map(inlineJson).join(', ')} ]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    return keys.length === 0 ? '{}' : `{ ${keys.map((key) => `${JSON.stringify(key)}: ${inlineJson(value[key])}`).join(', ')} }`;
  }
  return JSON.stringify(value);
}

/** Checks a sprint state's `reviews` block is in the layout this file renders, then returns the writer persisting the caller-mutated `reviews` over that block alone. */
function reviewsWriter(file, text, reviews) {
  const span = /\r?\n  "reviews": (\{[\s\S]*?\r?\n  \})/.exec(text);
  const layoutError = `${file} reviews block is not in the expected layout`;
  if (!span) fail(layoutError);
  let block;
  try {
    block = JSON.parse(span[1]);
  } catch (error) {
    fail(`${layoutError}: ${error.message}`);
  }
  if (stable(block) !== stable(reviews)) fail(layoutError);
  return () => {
    const eol = text.includes('\r\n') ? '\r\n' : '\n';
    const rendered = ['{', ...Object.keys(reviews).map((name, index, names) => `    ${JSON.stringify(name)}: ${inlineJson(reviews[name])}${index < names.length - 1 ? ',' : ''}`), '  }'].join(eol);
    const start = span.index + span[0].length - span[1].length;
    fs.writeFileSync(file, text.slice(0, start) + rendered + text.slice(start + span[1].length), 'utf8');
  };
}

function readVerdictState(file) {
  const text = fs.readFileSync(file, 'utf8');
  let state;
  try {
    state = JSON.parse(text);
  } catch (error) {
    fail(`${file}: ${error.message}`);
  }
  return { state, writeReviews: reviewsWriter(file, text, state?.reviews) };
}

function verdictNode(file, reviews, phase) {
  const impl = reviews?.impl;
  const node = phase === 'design' ? reviews?.design : impl?.waves?.[impl.wave - 1];
  if (!node || typeof node !== 'object' || Array.isArray(node)) fail(`${file} has no ${phase} review node${phase === 'impl' ? ' with waves (a legacy flat reviews.impl needs the wave-aware entry write first)' : ''}`);
  return node;
}

function reviewStateCheck(flags) {
  if (typeof flags.state !== 'string') fail('--state <path> required');
  const { state } = readVerdictState(flags.state);
  const { reviewers } = loadWorkflow(state.workflow ?? 'standard');
  const phases = REVIEW_NODES.filter((phase) => reviewers[phase].length > 0);
  phases.forEach((phase) => verdictNode(flags.state, state.reviews, phase));
  return { phases };
}

/** Merges one iteration's reviewer verdicts into the design node or the current impl wave node of a sprint `state.json` and keeps `latched` in step: a bare `APPROVE` latches the iteration unless the key is already latched, any other value clears the key's latch. Only the `reviews` block is rewritten; bad input or an unexpected layout writes nothing. */
function recordVerdicts(flags) {
  if (typeof flags.state !== 'string' || typeof flags.verdict !== 'string') fail('--state <path> and --verdict <key=value[;key=value…]> required');
  if (!REVIEW_NODES.includes(flags.phase)) fail(`--phase must be ${REVIEW_NODES.join(' or ')}`);
  if (!/^[1-9]\d*$/.test(flags.iteration)) fail('--iteration <positive integer> required');
  const iteration = Number(flags.iteration);
  const pairs = parseVerdictPairs(flags.verdict, reviewerKeys(flags.phase));
  const { state, writeReviews } = readVerdictState(flags.state);
  const node = verdictNode(flags.state, state.reviews, flags.phase);
  const key = `iter-${String(iteration).padStart(2, '0')}`;
  node.verdicts = { ...node.verdicts };
  node.verdicts[key] = { ...node.verdicts[key] };
  node.latched = { ...node.latched };
  pairs.forEach(([reviewer, value]) => {
    node.verdicts[key][reviewer] = value;
    if (value !== 'APPROVE') delete node.latched[reviewer];
    else if (!(reviewer in node.latched)) node.latched[reviewer] = iteration;
  });
  writeReviews();
  return { phase: flags.phase, iteration: key, verdicts: node.verdicts[key], latched: node.latched };
}

/** Production executable files changed between `sha` and HEAD; sprint artefacts never count. */
function changedProductionFiles(sha) {
  const files = runGit(['diff', '--name-only', '--no-renames', '-z', sha, 'HEAD']).split('\0');
  return files.filter((file) => file !== '' && isExecutable(file) && !isTest(file) && !file.startsWith('.asd/sprints/'));
}

/** Each reviewer's files across every iteration manifest of a wave's review directory, as reviewer to path set; External Review reads its scope file. */
function waveReviewScopes(waveDir) {
  const iterations = fs.existsSync(waveDir) ? fs.readdirSync(waveDir).filter((name) => /^iter-\d+$/.test(name)) : [];
  const scopes = new Map(INTERNAL_REVIEWERS.concat(EXTERNAL_REVIEWER).map((reviewer) => [reviewer, new Set()]));
  iterations.forEach((iteration) => scopes.forEach((files, reviewer) => {
    const file = path.join(waveDir, iteration, reviewer === EXTERNAL_REVIEWER ? `${reviewer}.scope.json` : `${reviewer}.manifest.json`);
    if (fs.existsSync(file)) JSON.parse(fs.readFileSync(file, 'utf8')).files.forEach((entry) => files.add(entry));
  }));
  return scopes;
}

/** Clears the current impl wave's APPROVE latches the code changed since the wave's last `iteration_heads` sha invalidates: a changed production file clears each latched reviewer whose manifests listed it, every latched reviewer when no manifest of the wave did. Writes `state.json` only when a latch clears; a legacy flat `reviews.impl` is wave 1. */
function latchRefresh(flags) {
  if (typeof flags.state !== 'string' || typeof flags['sprint-dir'] !== 'string') fail('--state <path> and --sprint-dir <sprint dir> required');
  const text = fs.readFileSync(flags.state, 'utf8');
  const { reviews } = JSON.parse(text);
  const impl = reviews && reviews.impl;
  const node = impl && (impl.waves ? impl.waves[impl.wave - 1] : impl);
  if (!node || typeof node !== 'object') fail(`${flags.state} has no impl review node`);
  const heads = Object.entries(node.iteration_heads || {}).filter(([key, sha]) => /^iter-\d+$/.test(key) && typeof sha === 'string' && sha !== '').sort(([a], [b]) => Number(a.slice(5)) - Number(b.slice(5)));
  const latched = Object.keys(node.latched || {});
  const unchanged = { cleared: [], files: [] };
  if (latched.length === 0 || heads.length === 0) return unchanged;
  const files = changedProductionFiles(gitRef(heads[heads.length - 1][1], 'iteration_heads sha'));
  if (files.length === 0) return unchanged;
  const scopes = waveReviewScopes(impl.waves ? path.join(flags['sprint-dir'], 'reviews', 'impl', `wave-${impl.wave}`) : path.join(flags['sprint-dir'], 'reviews', 'impl'));
  const isListed = (file) => [...scopes.values()].some((listed) => listed.has(file));
  const cleared = latched.filter((reviewer) => files.some((file) => !isListed(file) || (scopes.has(reviewer) && scopes.get(reviewer).has(file))));
  if (cleared.length === 0) return { cleared, files };
  const writeReviews = reviewsWriter(flags.state, text, reviews);
  cleared.forEach((reviewer) => delete node.latched[reviewer]);
  writeReviews();
  return { cleared, files };
}

/** What a liveness decision reads off a Claude subagent transcript (JSONL): when the agent started, when its newest still-unanswered tool call began (null when none is open), and whether its last message is a final assistant answer. An unparseable line, such as a half-written tail, is skipped. */
function transcriptProgress(text) {
  const parse = (line) => {
    try { return JSON.parse(line); } catch (_) { return null; }
  };
  const messages = text.split('\n').map(parse).filter((entry) => entry && (entry.type === 'assistant' || entry.type === 'user') && entry.message);
  const blocks = (entry, type) => (Array.isArray(entry.message.content) ? entry.message.content.filter((block) => block && block.type === type) : []);
  const answered = new Set(messages.flatMap((entry) => blocks(entry, 'tool_result').map((block) => block.tool_use_id)));
  const open = messages.flatMap((entry) => blocks(entry, 'tool_use').filter((block) => !answered.has(block.id)).map(() => Date.parse(entry.timestamp)));
  const last = messages[messages.length - 1];
  return {
    startedAt: messages.length === 0 ? NaN : Date.parse(messages[0].timestamp),
    openCallSince: open.length === 0 ? null : Math.max(...open),
    done: last !== undefined && last.type === 'assistant' && last.message.stop_reason === 'end_turn' && blocks(last, 'tool_use').length === 0,
  };
}

/** One liveness check of one agent, as `{status, reason?}`: `done` once its last message is a final answer; `stalled` when over `budgetMs` since it started (`over-budget`), or when its transcript neither grew nor changed mtime since `previous` while no tool call is open (`no-progress`) or its open call has passed the host's command ceiling (`tool-call-overrun`); `unobservable` when the transcript is missing on this and the previous check; else `running`. `previous` is the last check's `{size, mtimeMs}`, null when the transcript was missing then, undefined before the first check; `current` is `{size, mtimeMs, text}`, or null when missing. A first miss waits a check, since a just-dispatched agent may not have written its transcript yet. */
function agentLiveness(previous, current, now, budgetMs) {
  if (current === null) return previous === null ? { status: 'unobservable' } : { status: 'running' };
  const progress = transcriptProgress(current.text);
  if (progress.done) return { status: 'done' };
  if (budgetMs !== undefined && now - progress.startedAt > budgetMs) return { status: 'stalled', reason: 'over-budget' };
  if (!previous || previous.size !== current.size || previous.mtimeMs !== current.mtimeMs) return { status: 'running' };
  if (progress.openCallSince !== null && now - progress.openCallSince < TOOL_CALL_CEILING_MS) return { status: 'running' };
  return { status: 'stalled', reason: progress.openCallSince === null ? 'no-progress' : 'tool-call-overrun' };
}

/** The transcript of subagent `id` under `<projectsDir>/<project>/<session>/subagents/`, or null. */
function findTranscript(projectsDir, id) {
  if (!fs.existsSync(projectsDir)) return null;
  const subdirs = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(dir, entry.name));
  return subdirs(projectsDir).flatMap(subdirs).map((session) => path.join(session, 'subagents', `agent-${id}.jsonl`)).find((file) => fs.existsSync(file)) || null;
}

function transcriptSnapshot(file) {
  if (file === null || !fs.existsSync(file)) return null;
  const stat = fs.statSync(file);
  return { size: stat.size, mtimeMs: stat.mtimeMs, text: fs.readFileSync(file, 'utf8') };
}

/** Whether a reviewer's `{return, manifest}` entry names a return file that exists and passes `checkReview` for the phase and reviewer the dispatch's own manifest names, so a verdict line of another reviewer or phase is no return; a manifest without a `reviewer` (an External Review scope file) means External Review. A missing or invalid file is false. */
function isReviewReturned(entry) {
  try {
    const manifest = JSON.parse(fs.readFileSync(entry.manifest, 'utf8'));
    const phase = manifest.phase.replace(/-review$/, '');
    const reviewer = manifest.reviewer === undefined ? EXTERNAL_REVIEWER : manifest.reviewer;
    if (!REVIEW_NODES.includes(phase) || !reviewerKeys(phase).includes(reviewer)) return false;
    checkReview(phase, reviewer, fs.readFileSync(entry.return, 'utf8'), entry.manifest);
    return true;
  } catch (_) {
    return false;
  }
}

/** The `--returns` file's agent id to `{return, manifest}` map, `{}` while the file is missing or unparseable. */
function readReturns(file) {
  try {
    const returns = JSON.parse(fs.readFileSync(file, 'utf8'));
    return returns !== null && typeof returns === 'object' ? returns : {};
  } catch (_) {
    return {};
  }
}

/** Checks each `--agents` Claude subagent's transcript, under `$CLAUDE_CONFIG_DIR/projects` when that is set and `~/.claude/projects` otherwise, every `--interval` seconds and prints one `STALL <id> <reason>` line per stalled agent, which it then stops watching; silent while agents progress, it returns once every agent is done or stalled. An agent whose `--returns` entry names a return file passing `checkReview` is done, whatever its transcript shows. A transcript missing on two consecutive checks fails the command with a non-zero exit instead of a stall line, so a host whose transcripts it cannot find never gets a healthy agent stopped. */
async function agentLivenessCommand(flags) {
  if (typeof flags.agents !== 'string') fail('--agents <id,...> required');
  const ids = [...new Set(flags.agents.split(','))];
  const invalid = ids.find((id) => !/^[A-Za-z0-9_-]+$/.test(id));
  if (invalid !== undefined) fail(`--agents id invalid: ${invalid}`);
  const intervalMs = positiveInteger(flags.interval, '--interval') * 1000;
  const budgetMs = flags['budget-min'] === undefined ? undefined : positiveInteger(flags['budget-min'], '--budget-min') * 60000;
  const projectsDir = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  const watched = new Map(ids.map((id) => [id, { file: null, previous: undefined }]));
  for (;;) {
    const returns = flags.returns === undefined ? {} : readReturns(flags.returns);
    for (const [id, agent] of watched) {
      if (returns[id] && isReviewReturned(returns[id])) {
        watched.delete(id);
        continue;
      }
      agent.file = agent.file || findTranscript(projectsDir, id);
      const current = transcriptSnapshot(agent.file);
      const verdict = agentLiveness(agent.previous, current, Date.now(), budgetMs);
      if (verdict.status === 'unobservable') fail(`agent-liveness: no transcript for agent ${id} under ${projectsDir} ($CLAUDE_CONFIG_DIR/projects, else ~/.claude/projects)`);
      if (verdict.status === 'stalled') process.stdout.write(`STALL ${id} ${verdict.reason}\n`);
      if (verdict.status !== 'running') watched.delete(id);
      agent.previous = current === null ? null : { size: current.size, mtimeMs: current.mtimeMs };
    }
    if (watched.size === 0) return 0;
    await delay(intervalMs);
  }
}

/** A timing ledger's open and close entries in order; an unparseable line, such as a half-written tail, is skipped. */
function timingEntries(text) {
  const parse = (line) => {
    try { return JSON.parse(line); } catch (_) { return null; }
  };
  return text.split('\n').map(parse).filter((entry) => entry && (entry.op === 'open' || entry.op === 'close') && typeof entry.id === 'string');
}

/** Replays ledger entries: the ops still open keyed by id, the close entries, and the ids of closes no open preceded; a `continued` close needs none, it continues an op an earlier close ended. */
function ledgerState(entries) {
  const open = new Map();
  const closed = [];
  const unpaired = [];
  for (const entry of entries) {
    if (entry.op === 'open') {
      open.set(entry.id, entry);
      continue;
    }
    if (!open.delete(entry.id) && entry.outcome !== 'continued') unpaired.push(entry.id);
    closed.push(entry);
  }
  return { open, closed, unpaired };
}

/** Each id's latest close entry, dropped when the id was opened again after it. */
function latestCloses(entries) {
  const closes = new Map();
  for (const entry of entries) {
    closes.delete(entry.id);
    if (entry.op === 'close') closes.set(entry.id, entry);
  }
  return closes;
}

function phaseName(id) {
  return id.replace(/#\d+$/, '');
}

function phaseOrdinal(id) {
  const match = /#(\d+)$/.exec(id);
  return match === null ? 1 : Number(match[1]);
}

/** The op an id names in `ops` (open ops by id, or latest closes): its exact id, else the latest phase op its bare phase name names. */
function resolveOp(ops, id) {
  if (ops.has(id)) return ops.get(id);
  return [...ops.values()].reverse().find((entry) => entry.kind === 'phase' && phaseName(entry.id) === id);
}

function closeEntry(entry, end, outcome) {
  return { op: 'close', id: entry.id, kind: entry.kind, parent: entry.parent, start: entry.start, end, outcome, attrs: entry.attrs };
}

/** Text appending `entries` to a ledger holding `text`, starting a fresh line after a half-written tail. */
function ledgerAppendText(text, entries) {
  if (entries.length === 0) return '';
  const separator = text !== '' && !text.endsWith('\n') ? '\n' : '';
  return separator + entries.map((entry) => `${JSON.stringify(entry)}\n`).join('');
}

function timingIds(value, name) {
  if (value === undefined) return [];
  const ids = typeof value === 'string' ? value.split(',').map((id) => id.trim()) : [];
  if (ids.length === 0 || ids.includes('')) fail(`${name} <id,...> must list non-empty ids`);
  return ids;
}

function timingAttrs(value) {
  if (value === undefined) return {};
  return Object.fromEntries(value.split(/;|,(?=\s*[^=;,\s]+\s*=)/).map((pair) => {
    const at = pair.indexOf('=');
    if (at < 1) fail(`--attrs entry must be k=v: ${pair}`);
    return [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
  }));
}

/** Validates `timing`'s flags into `{close, outcome, open, kind, parent, attrs}`. */
function timingRequest(flags) {
  const close = timingIds(flags.close, '--close');
  const open = timingIds(flags.open, '--open');
  if (close.length === 0 && open.length === 0) fail('--close <id,...> or --open <id,...> required');
  if (flags.outcome !== undefined && close.length === 0) fail('--outcome applies to --close only');
  const outcome = flags.outcome === undefined ? 'done' : flags.outcome;
  if (!TIMING_OUTCOMES.includes(outcome)) fail(`--outcome must be ${TIMING_OUTCOMES.join(' or ')}`);
  if (open.length === 0 && [flags.kind, flags.parent, flags.attrs].some((value) => value !== undefined)) fail('--kind/--parent/--attrs apply to --open only');
  if (open.length > 0 && !TIMING_KINDS.includes(flags.kind)) fail(`--kind must be one of ${TIMING_KINDS.join(', ')}`);
  if (flags.context !== undefined && (flags.kind !== 'dispatch' || typeof flags.context !== 'string' || !flags.context.trim())) fail('--context <path> applies to dispatch opens');
  const badPhase = flags.kind === 'phase' ? open.find((name) => !/^[a-z]+(-[a-z]+)*$/.test(name)) : undefined;
  if (badPhase !== undefined) fail(`--open of a phase takes its bare phase name: ${badPhase}`);
  return { close, outcome, open, kind: flags.kind, parent: flags.parent, context: flags.context, attrs: timingAttrs(flags.attrs) };
}

/** The close entries for one `--close` id, given the `entries` so far and the `open` ops (updated). An open op closes after its still-open children, which take its outcome (warns); an id closed as `interrupted` by a recovery closes again as `continued`, running from that close's end; any other already-closed id is skipped (warns); an id never opened writes nothing (warns). */
function timingCloses(entries, open, id, outcome, now, warnings) {
  const entry = resolveOp(open, id);
  if (entry !== undefined) return closeWithChildren(open, entry, now, outcome, warnings);
  const previous = resolveOp(latestCloses(entries), id);
  if (previous === undefined) {
    warnings.push(`close of ${id} matches no open op`);
    return [];
  }
  if (previous.outcome === 'interrupted' && outcome !== 'interrupted') return [closeEntry({ ...previous, start: previous.end }, now, 'continued')];
  warnings.push(`close of ${previous.id} skipped: already closed`);
  return [];
}

/** Closes `entry` and, before it, every op still open under it, deepest first, all at `end` with `outcome`; each child warns. */
function closeWithChildren(open, entry, end, outcome, warnings) {
  const children = [...open.values()].filter((child) => child.parent === entry.id);
  const closes = children.flatMap((child) => {
    warnings.push(`close of ${entry.id} closed open child ${child.id}`);
    const childOutcome = child.kind === 'dispatch' && child.attrs?.impl_wave ? 'interrupted' : outcome;
    return closeWithChildren(open, child, end, childOutcome, warnings);
  });
  open.delete(entry.id);
  return closes.concat(closeEntry(entry, end, outcome));
}

/** Fill missing routing and bundle attrs. Warn on unresolved routing or a failed lookup. */
function fillDispatchAttrs(id, request, lookups, warnings) {
  const filled = { ...request.attrs };
  if (request.context !== undefined) {
    delete filled.context_bytes;
    delete filled.context_digest;
  }
  const missing = () => ['agent', 'tier', 'model'].filter((key) => filled[key] === undefined);
  const fillFrom = (found) => missing().forEach((key) => { if (found && found[key] !== undefined) filled[key] = found[key]; });
  try {
    if (missing().length > 0 && lookups.routed) {
      const routed = lookups.routed(id);
      if (!routed?.agent || filled.agent === undefined || routed.agent === filled.agent) fillFrom(routed);
    }
    if (missing().length > 0 && lookups.agentAttrs && filled.agent !== undefined) fillFrom(lookups.agentAttrs(filled.agent));
    const context = lookups.context?.(id, filled.impl_wave, request.context);
    if (filled.context_bytes === undefined) {
      const bytes = context?.bytes ?? (request.context === undefined ? lookups.contextBytes?.(id) : undefined);
      if (bytes !== undefined) filled.context_bytes = bytes;
    }
    if (context?.digest && Number(filled.context_bytes) === context.bytes) filled.context_digest = context.digest;
  } catch (error) {
    warnings.push(`open of ${id}: dispatch attrs lookup failed: ${error.message}`);
  }
  if (missing().length > 0) warnings.push(`open of ${id}: ${missing().join(', ')} unresolved`);
  return filled;
}

/** The first `<base>#<n>` (n from 2) not in `held`, `base` being `id` without its trailing `#<n>`. */
function nextFreeId(held, id) {
  let ordinal = 2;
  while (held.has(`${phaseName(id)}#${ordinal}`)) ordinal += 1;
  return `${phaseName(id)}#${ordinal}`;
}

/** Process closes before opens and return ledger text to append plus warnings. Reject duplicate opens and dispatches outside an open phase. */
function timingAppend(text, flags, now, lookups = {}) {
  const request = timingRequest(flags);
  const entries = timingEntries(text);
  const { open } = ledgerState(entries);
  const warnings = [];
  const written = [];
  for (const id of request.close) written.push(...timingCloses(entries.concat(written), open, id, request.outcome, now, warnings));
  const phaseOpens = entries.filter((entry) => entry.op === 'open' && entry.kind === 'phase').map((entry) => phaseName(entry.id));
  const held = new Set(entries.map((entry) => entry.id));
  for (const name of request.open) {
    const id = request.kind === 'phase' ? `${name}#${phaseOpens.filter((opened) => opened === name).length + 1}` : name;
    if (request.kind === 'phase' && [...open.values()].some((entry) => entry.kind === 'phase' && phaseName(entry.id) === name)) {
      warnings.push(`open of ${name} skipped: already open`);
      continue;
    }
    if (held.has(id)) {
      warnings.push(`open of ${id} skipped: id already in the ledger, next free id ${nextFreeId(held, id)}`);
      continue;
    }
    const parent = openParent(open, request);
    if (['dispatch', 'external-review'].includes(request.kind) && !hasOpenPhase(open, parent)) {
      warnings.push(`open of ${id} skipped: ${parent === null ? 'no parent' : `parent ${parent}`} has no open phase`);
      continue;
    }
    held.add(id);
    const attrs = request.kind === 'dispatch' ? fillDispatchAttrs(id, request, lookups, warnings) : request.attrs;
    const entry = { op: 'open', id, kind: request.kind, parent, start: now, attrs };
    open.set(id, entry);
    if (request.kind === 'phase') phaseOpens.push(name);
    written.push(entry);
  }
  return { text: ledgerAppendText(text, written), warnings };
}

/** A new op's parent: the open op `--parent` names, kept verbatim when none is open; without `--parent`, the open phase op for any op but a phase. */
function openParent(open, request) {
  if (request.parent !== undefined) {
    const named = resolveOp(open, request.parent);
    return named === undefined ? request.parent : named.id;
  }
  const phase = request.kind === 'phase' ? undefined : [...open.values()].reverse().find((entry) => entry.kind === 'phase');
  return phase === undefined ? null : phase.id;
}

/** Validate dispatch ancestry, including nested ops and legacy open records with invalid links. */
function hasOpenPhase(open, parent) {
  const seen = new Set();
  while (open.has(parent) && !seen.has(parent)) {
    const entry = open.get(parent);
    if (entry.kind === 'phase') return true;
    seen.add(parent);
    parent = entry.parent;
  }
  return false;
}

/** The `{text, warnings}` closing every op a ledger holding `text` leaves open as `interrupted`, at the latest of its start, the ledger's last timestamp and `headDate` (the HEAD commit's ISO 8601 date). */
function timingRecover(text, headDate) {
  const head = Date.parse(headDate);
  if (!Number.isFinite(head)) fail(`HEAD commit date unreadable: ${headDate}`);
  const entries = timingEntries(text);
  const end = new Date(Math.max(head, ...entries.flatMap((entry) => [entry.start, entry.end]).map(Date.parse).filter(Number.isFinite))).toISOString();
  const closes = [...ledgerState(entries).open.values()].map((entry) => closeEntry(entry, end, 'interrupted'));
  return { text: ledgerAppendText(text, closes), warnings: [] };
}

/** Read dispatch bundle size and, for an implementation wave, its content identity. */
function timingContext(ledger, id, implWave, contextPath) {
  const slug = path.basename(path.dirname(path.resolve(ledger)));
  const ids = implWave === undefined ? [id, phaseName(id)] : [id];
  const candidates = contextPath === undefined
    ? ids.map((name) => path.join(scratchDir(), `${slug}-${name.replace(/[/ ]/g, '-')}.context.md`))
    : [contextPath];
  for (const file of candidates) {
    const stat = fs.statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) continue;
    if (implWave === undefined) return { bytes: stat.size };
    const bundle = fs.readFileSync(file);
    return { bytes: bundle.length, digest: crypto.createHash('sha256').update(bundle).digest('hex') };
  }
  return undefined;
}

/** Read bundle measurement, sprint task routing or the relevant host's canonical agent metadata on demand. */
function timingLookups(ledger) {
  const statePath = path.join(path.dirname(ledger), 'state.json');
  return {
    context: (id, implWave, contextPath) => timingContext(ledger, id, implWave, contextPath),
    routed: (id) => {
      if (!fs.existsSync(statePath)) return undefined;
      const routed = (JSON.parse(fs.readFileSync(statePath, 'utf8')).task_routing || {})[phaseName(id)];
      const agent = routed && routed.execution === 'agent' && routed.tier !== undefined ? (routed.tier === 'standard' ? 'asd-dev' : `asd-dev-${routed.tier}`) : undefined;
      return routed && { agent, tier: routed.tier, model: routed.resolved_model };
    },
    agentAttrs: (agent) => {
      const { VARIANT_SUFFIXES, CODEX_QUOTA_SUFFIX, codexQuotaFallback, loadReleaseManifest, resolveModelFamily, parseCanonicalFrontmatter, normalizeText } = require('./sync.js');
      const host = process.env.CLAUDECODE === '1' ? 'claude' : 'codex';
      const quota = host === 'codex' && agent.endsWith(CODEX_QUOTA_SUFFIX);
      const role = quota ? agent.slice(0, -CODEX_QUOTA_SUFFIX.length) : agent;
      const suffix = VARIANT_SUFFIXES.find((candidate) => role.endsWith(`-${candidate}`));
      const base = suffix === undefined ? role : role.slice(0, -(suffix.length + 1));
      const file = path.join(__dirname, 'agents', `${base}.md`);
      if (!/^[a-z0-9-]+$/.test(base) || !fs.existsSync(file)) return undefined;
      const { meta } = parseCanonicalFrontmatter(normalizeText(fs.readFileSync(file, 'utf8')));
      const variant = suffix === undefined ? undefined : (meta.variants || {})[suffix];
      const model = [variant, meta].map((source) => source && source[host] && source[host].model).find((value) => value !== undefined);
      const tier = suffix === undefined ? 'standard' : suffix;
      if (!quota) return { tier, model };
      const manifest = loadReleaseManifest(path.dirname(__dirname));
      const fallback = codexQuotaFallback({ model }, manifest);
      return { tier, model: fallback ? resolveModelFamily(manifest, host, fallback.model) : undefined };
    },
  };
}

/** Runs `timing` or `timing-recover` as one append to `--ledger`, a missing ledger a no-op unless `timing --create`. Any failure, a malformed command line included, prints one stderr warning and still exits 0, so recording never stops the workflow. */
function timingCommand(command, args) {
  try {
    const flags = parseFlagArgs(args, ['create'], command === 'timing');
    warnIgnoredFlags(command, flags);
    if (typeof flags.ledger !== 'string') fail('--ledger <path> required');
    const exists = fs.existsSync(flags.ledger);
    if (!exists && !(command === 'timing' && flags.create === true)) return 0;
    const text = exists ? fs.readFileSync(flags.ledger, 'utf8') : '';
    const result = command === 'timing' ? timingAppend(text, flags, new Date().toISOString(), timingLookups(flags.ledger)) : timingRecover(text, runGit(['log', '-1', '--format=%cI']).trim());
    if (result.text !== '') fs.appendFileSync(flags.ledger, result.text, 'utf8');
    if (result.warnings.length > 0) process.stderr.write(`${command}: ${result.warnings.join('; ')}\n`);
  } catch (error) {
    process.stderr.write(`${command}: warning, nothing recorded: ${error.message}\n`);
  }
  return 0;
}

/** Closed ops as `{id, kind, parent, start, end, ms, negative, outcome, attrs}`, times in epoch ms; a close without a readable start and end is left out, a negative duration clamped to 0 and marked. */
function closedOps(closed) {
  return closed.filter((entry) => Number.isFinite(Date.parse(entry.start)) && Number.isFinite(Date.parse(entry.end))).map((entry) => {
    const start = Date.parse(entry.start);
    const end = Date.parse(entry.end);
    return { id: entry.id, kind: entry.kind, parent: entry.parent, start, end, ms: Math.max(0, end - start), negative: end < start, outcome: entry.outcome, attrs: entry.attrs || {} };
  });
}

function seconds(ms) {
  return Math.round(ms / 1000);
}

function median(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Length of the union of `{start, end}` intervals, in ms. */
function unionMs(intervals) {
  let total = 0;
  let reach = -Infinity;
  for (const { start, end } of intervals.slice().sort((a, b) => a.start - b.start)) {
    total += Math.max(0, end - Math.max(start, reach));
    reach = Math.max(reach, end);
  }
  return total;
}

function groupTotals(ops, keyOf) {
  const groups = new Map();
  ops.forEach((op) => {
    const group = groups.get(keyOf(op)) || { count: 0, ms: 0 };
    groups.set(keyOf(op), { count: group.count + 1, ms: group.ms + op.ms });
  });
  return groups;
}

function phaseAndKindTotals(ops) {
  return { by_phase: groupTotals(ops.filter((op) => op.kind === 'phase'), (op) => phaseName(op.id)), by_kind: groupTotals(ops, (op) => op.kind) };
}

function totalsInSeconds(groups) {
  return Object.fromEntries([...groups].map(([key, group]) => [key, { count: group.count, seconds: seconds(group.ms) }]));
}

function modelTotals(ops) {
  const timed = ops.filter((op) => op.kind === 'dispatch' || op.kind === 'external-review');
  return [...groupTotals(timed, (op) => JSON.stringify([op.attrs.agent || null, op.attrs.tier || null, op.attrs.model || null]))].map(([key, group]) => {
    const [agent, tier, model] = JSON.parse(key);
    return { agent, tier, model, count: group.count, seconds: seconds(group.ms) };
  });
}

/** The slow set: the SLOW_TOP_N longest leaf machine ops (no other machine op names them as `parent`) plus every one over SLOW_MINUTES, longest first. Durations are machine time, overlapping user-wait ops subtracted; each op carries its excess over its kind's median in this sprint. */
function slowOps(ops) {
  const waits = ops.filter((op) => op.kind === 'user-wait');
  const machine = ops.filter((op) => LEAF_MACHINE_KINDS.includes(op.kind)).map((op) => ({
    ...op, ms: op.ms - unionMs(waits.map((wait) => ({ start: Math.max(wait.start, op.start), end: Math.min(wait.end, op.end) }))),
  }));
  const parents = new Set(machine.map((op) => op.parent));
  const leaves = machine.filter((op) => !parents.has(op.id));
  const kindMedian = (kind) => median(leaves.filter((op) => op.kind === kind).map((op) => op.ms));
  return leaves.slice().sort((a, b) => b.ms - a.ms).filter((op, rank) => rank < SLOW_TOP_N || op.ms > SLOW_MINUTES * 60000).map((op) => ({
    id: op.id, kind: op.kind, parent: op.parent, seconds: seconds(op.ms), excess_seconds: seconds(op.ms - kindMedian(op.kind)), outcome: op.outcome, attrs: op.attrs,
  }));
}

function reworkTotals(ops) {
  const total = (picked) => ({ count: picked.length, seconds: seconds(picked.reduce((sum, op) => sum + op.ms, 0)), ids: picked.map((op) => op.id) });
  return {
    reentries: total(ops.filter((op) => op.kind === 'phase' && phaseOrdinal(op.id) > 1)),
    iterations: total(ops.filter((op) => op.kind === 'review-iteration' && Number(op.attrs.iteration) >= 2)),
    interrupted: total(ops.filter((op) => op.outcome === 'interrupted')),
  };
}

/** Context bundle bytes of the closed dispatch `ops`: the total, per agent `{count, bytes}`, and the ids of the dispatches whose bundle size was not recorded. */
function contextByteTotals(ops) {
  const dispatches = ops.filter((op) => op.kind === 'dispatch');
  const sized = dispatches.filter((op) => Number.isFinite(Number(op.attrs.context_bytes)) && op.attrs.context_bytes !== '');
  const byAgent = {};
  sized.forEach((op) => {
    const group = byAgent[op.attrs.agent || 'unknown'] || { count: 0, bytes: 0 };
    byAgent[op.attrs.agent || 'unknown'] = { count: group.count + 1, bytes: group.bytes + Number(op.attrs.context_bytes) };
  });
  return { total: sized.reduce((sum, op) => sum + Number(op.attrs.context_bytes), 0), by_agent: byAgent, dispatches_without: dispatches.filter((op) => !sized.includes(op)).map((op) => op.id) };
}

/** Implementation wave context counts each measured bundle once. Continued closes supersede an interrupted close for the same dispatch. */
function implWaveSummaries(open, closed) {
  const latest = new Map([...closed, ...open.values()].map((entry) => [entry.id, entry]));
  const waves = new Map();
  for (const entry of latest.values()) {
    const wave = String(entry.attrs?.impl_wave ?? '');
    if (entry.kind !== 'dispatch' || !/^[1-9]\d*$/.test(wave)) continue;
    if (!waves.has(wave)) waves.set(wave, { context_bytes: 0, context_missing: [], dispatches: [], seen: new Set() });
    const summary = waves.get(wave);
    const bytes = Number(entry.attrs.context_bytes);
    const digest = entry.attrs.context_digest;
    if (entry.attrs.context_bytes === '' || !Number.isSafeInteger(bytes) || bytes < 0 || !/^[a-f0-9]{64}$/.test(digest)) {
      summary.context_missing.push(entry.id);
    } else if (!summary.seen.has(digest)) {
      summary.seen.add(digest);
      summary.context_bytes += bytes;
    }
    const completed = entry.outcome === 'done' || entry.outcome === 'continued';
    summary.dispatches.push({ id: entry.id, completed_at: completed ? entry.end : null, outcome: entry.outcome ?? null });
  }
  return Object.fromEntries([...waves].map(([wave, { seen, ...summary }]) => [wave, summary]));
}

/** Milliseconds of the longest closed full-suite `suite` op of `ops`, null when it ran none. */
function fullSuiteMs(ops) {
  const full = ops.filter((op) => op.kind === 'suite' && op.attrs.scope === 'full');
  return full.length === 0 ? null : Math.max(...full.map((op) => op.ms));
}

/** The sprint's full-suite seconds against the median of archived ledgers' (null under `SUITE_BASELINE_MIN_SAMPLES`); `over` when the sprint's exceeds `SUITE_OVER_FACTOR` times it, compared in milliseconds and rounded only in the reported seconds. */
function suiteFullTotals(ops, archivedTexts) {
  const samples = archivedTexts.map((text) => fullSuiteMs(closedOps(ledgerState(timingEntries(text)).closed))).filter((value) => value !== null);
  const sprintMs = fullSuiteMs(ops);
  const baselineMs = samples.length < SUITE_BASELINE_MIN_SAMPLES ? null : median(samples);
  return { sprint_seconds: sprintMs === null ? null : seconds(sprintMs), baseline_median: baselineMs === null ? null : seconds(baselineMs), over: sprintMs !== null && baselineMs !== null && sprintMs > SUITE_OVER_FACTOR * baselineMs };
}

/** Per phase and kind, the median of archived sprints' totals and how many sprints recorded it; null with no archived ledger. */
function timingBaseline(archivedTexts) {
  if (archivedTexts.length === 0) return null;
  const sprints = archivedTexts.map((text) => phaseAndKindTotals(closedOps(ledgerState(timingEntries(text)).closed)));
  const medians = (field) => {
    const samples = new Map();
    sprints.forEach((totals) => totals[field].forEach((group, key) => samples.set(key, (samples.get(key) || []).concat(group.ms))));
    return Object.fromEntries([...samples].map(([key, values]) => [key, { median_seconds: seconds(median(values)), sprints: values.length }]));
  };
  return { ledgers: archivedTexts.length, by_phase: medians('by_phase'), by_kind: medians('by_kind') };
}

/** Stretches over SLOW_MINUTES inside a closed phase op that no other op overlaps, as `{phase, start, seconds}` by start; an op still open covers to the phase's end. */
function idleStretches(all) {
  const limitMs = SLOW_MINUTES * 60000;
  return all.filter((phase) => phase.kind === 'phase' && Number.isFinite(phase.end)).flatMap((phase) => {
    const covers = all.filter((op) => op.kind !== 'phase').map((op) => ({ start: Math.max(op.start, phase.start), end: Math.min(op.end, phase.end) }))
      .filter((cover) => cover.end > cover.start).sort((a, b) => a.start - b.start);
    const stretches = [];
    let reach = phase.start;
    for (const cover of covers.concat({ start: phase.end, end: phase.end })) {
      if (cover.start - reach > limitMs) stretches.push({ phase: phase.id, start: new Date(reach).toISOString(), seconds: seconds(cover.start - reach) });
      reach = Math.max(reach, cover.end);
    }
    return stretches;
  }).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

function timingGaps(ops, open, unpaired) {
  const openOps = [...open.values()].map((entry) => ({ id: entry.id, kind: entry.kind, start: Date.parse(entry.start), end: Infinity }));
  const all = ops.concat(openOps);
  const phases = all.filter((op) => op.kind === 'phase');
  const inPhase = (op) => phases.some((phase) => op.start >= phase.start && op.start <= phase.end);
  return {
    close_without_open: unpaired,
    outside_phase: all.filter((op) => op.kind !== 'phase' && !inPhase(op)).map((op) => op.id),
    open: [...open.values()].map((entry) => ({ id: entry.id, kind: entry.kind, start: entry.start })),
    negative: ops.filter((op) => op.negative).map((op) => op.id),
    idle: idleStretches(all),
  };
}

/** The deterministic timing summary of a ledger holding `text` (null when it is missing) against archived sprints' ledger texts; it reads no clock, so an op still open is reported open, never measured. Machine time is the phase union minus the user-wait union; unaccounted time is wall time outside every phase; `gaps.idle` lists phase stretches no op covers. */
function timingSummary(text, archivedTexts) {
  if (text === null) return { timing: null };
  const entries = timingEntries(text);
  const { open, closed, unpaired } = ledgerState(entries);
  const ops = closedOps(closed);
  const ofKind = (kind) => ops.filter((op) => op.kind === kind);
  const stamps = entries.flatMap((entry) => [entry.start, entry.end]).map(Date.parse).filter(Number.isFinite);
  const wallMs = stamps.length === 0 ? 0 : Math.max(...stamps) - Math.min(...stamps);
  const waitMs = unionMs(ofKind('user-wait'));
  const totals = phaseAndKindTotals(ops);
  const implWaves = implWaveSummaries(open, closed);
  return {
    timing: {
      wall_seconds: seconds(wallMs),
      machine_seconds: seconds(unionMs(ofKind('phase').concat(ofKind('user-wait'))) - waitMs),
      user_wait_seconds: seconds(waitMs),
      unaccounted_seconds: seconds(wallMs - unionMs(ofKind('phase'))),
      by_phase: totalsInSeconds(totals.by_phase),
      by_kind: totalsInSeconds(totals.by_kind),
      by_model: modelTotals(ops),
      slow: slowOps(ops),
      user_waits: ofKind('user-wait').sort((a, b) => a.start - b.start).map((op) => ({ id: op.id, gate: op.attrs.gate || null, parent: op.parent, start: new Date(op.start).toISOString(), seconds: seconds(op.ms), outcome: op.outcome })),
      rework: reworkTotals(ops),
      baseline: timingBaseline(archivedTexts),
      context_bytes: contextByteTotals(ops),
      ...(Object.keys(implWaves).length > 0 && { impl_waves: implWaves }),
      suite_full: suiteFullTotals(ops, archivedTexts),
      gaps: timingGaps(ops, open, unpaired),
    },
  };
}

function timingSummaryCommand(flags) {
  if (typeof flags.ledger !== 'string' || typeof flags.archive !== 'string') fail('--ledger <path> and --archive <archived sprints dir> required');
  const sprints = fs.existsSync(flags.archive) ? fs.readdirSync(flags.archive, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort() : [];
  const archived = sprints.map((sprint) => path.join(flags.archive, sprint, TIMING_LEDGER)).filter((file) => fs.existsSync(file)).map((file) => fs.readFileSync(file, 'utf8'));
  return timingSummary(fs.existsSync(flags.ledger) ? fs.readFileSync(flags.ledger, 'utf8') : null, archived);
}

/** Every Markdown heading outside fenced code blocks: its line index, level and exact text. A fence closes only on its opener's character, at least the opener's length, with nothing but whitespace after (CommonMark). */
function markdownHeadings(lines) {
  const headings = [];
  let fence = null;
  lines.forEach((line, index) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && /^[ \t]*$/.test(marker[2])) fence = null;
      return;
    }
    if (marker && !(marker[1][0] === '`' && marker[2].includes('`'))) {
      fence = marker[1];
      return;
    }
    const match = line.match(/^(#{1,6})[ \t]+(.*?)[ \t]*$/);
    if (match) headings.push({ index, level: match[1].length, text: match[2] });
  });
  return headings;
}

/** The section of `text` whose heading text is exactly `heading`: the heading line through the line before the next heading of the same or higher level, LF-normalized. Zero or several matches fail. */
function markdownSection(text, heading) {
  const lines = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const headings = markdownHeadings(lines);
  const matches = headings.filter((entry) => entry.text === heading);
  if (matches.length !== 1) fail(`heading "${heading}": ${matches.length} matches`);
  const [start] = matches;
  const end = headings.find((entry) => entry.index > start.index && entry.level <= start.level);
  return `${lines.slice(start.index, end ? end.index : lines.length).join('\n')}\n`;
}

function refFile(ref) {
  const cut = ref.indexOf('#');
  return cut === -1 ? ref : ref.slice(0, cut);
}

/** The grant rows of the table in `tableText` (providers.md), each `{role, phase, refs}`. */
function grantRows(tableText) {
  const blocks = [...markdownSection(tableText, CONTEXT_SECTION).matchAll(/^```json\n([\s\S]*?)\n```$/gm)];
  if (blocks.length !== 1) fail(`"${CONTEXT_SECTION}" must hold one json block, found ${blocks.length}`);
  const rows = JSON.parse(blocks[0][1]);
  if (!Array.isArray(rows) || rows.some((row) => !row || typeof row.role !== 'string' || typeof row.phase !== 'string')) fail('grant rows must be {role, phase, refs}');
  return rows;
}

/** The refs the grant table in `tableText` (providers.md) gives `role` in `phase`: every row of the role — a tier variant reads as its base agent — whose phase is `phase` or `*`, in table order, a repeated ref keeping its first occurrence. Tier-variant suffixes are owned by sync.js, required lazily so role-free commands never load it. */
function contextRefs(tableText, role, phase) {
  const rows = grantRows(tableText);
  const { CODEX_QUOTA_SUFFIX, VARIANT_SUFFIXES } = require('./sync.js');
  const primary = role.endsWith(CODEX_QUOTA_SUFFIX) ? role.slice(0, -CODEX_QUOTA_SUFFIX.length) : role;
  const base = primary.replace(new RegExp(`-(${VARIANT_SUFFIXES.join('|')})$`), '');
  const matched = rows.filter((row) => row.role === base && (row.phase === '*' || row.phase === phase));
  if (matched.length === 0) fail(`no grant row for role "${role}" in phase "${phase}"`);
  return [...new Set(matched.flatMap((row) => stringArray(row.refs, `refs of ${row.role} ${row.phase}`)))];
}

/** The context bundle: per ref, one `<!-- <ref> -->` line, then its section — or the whole file for a ref without `#` — in ref order. `files` maps each repo path to its text, null when absent; any unresolved ref fails. */
function contextBundle(refs, files) {
  return refs.map((ref) => {
    const text = files[refFile(ref)];
    if (typeof text !== 'string') fail(`ref "${ref}": file not found`);
    if (ref === refFile(ref)) return `<!-- ${ref} -->\n${text.replace(/\r\n/g, '\n').replace(/\n?$/, '\n')}`;
    try {
      return `<!-- ${ref} -->\n${markdownSection(text, ref.slice(ref.indexOf('#') + 1))}`;
    } catch (error) {
      return fail(`ref "${ref}": ${error.message}`);
    }
  }).join('');
}

function sectionCommand(flags) {
  if (typeof flags.file !== 'string' || typeof flags.heading !== 'string') fail('--file <path> and --heading <text> required');
  return markdownSection(fs.readFileSync(flags.file, 'utf8'), flags.heading);
}

/** The bundle text and ref count for `flags.role` in `flags.phase`. With `flags['base-ref']`, the review-policy, external-review and reliability-checklist template refs read from that git ref instead of the working tree, and one absent there, or lacking a granted section, is omitted with a stderr note. */
function buildContext(flags) {
  const root = path.join(__dirname, '..');
  const baseRef = verifiedBaseRef(flags);
  const readText = (file) => (baseRef !== null && BASE_REF_FILES.includes(file) ? gitShow(baseRef, file) : fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null);
  const allRefs = contextRefs(fs.readFileSync(path.join(__dirname, 'rules', 'providers.md'), 'utf8'), flags.role, flags.phase);
  const read = Object.fromEntries([...new Set(allRefs.map(refFile))].map((file) => [file, readText(file)]));
  const sectionAbsent = (ref) => ref !== refFile(ref) && !markdownHeadings(read[refFile(ref)].replace(/\r\n/g, '\n').split('\n')).some((entry) => entry.text === ref.slice(ref.indexOf('#') + 1));
  const omitted = allRefs.filter((ref) => baseRef !== null && BASE_REF_FILES.includes(refFile(ref)) && (read[refFile(ref)] === null || sectionAbsent(ref)));
  new Set(omitted.map((ref) => (read[refFile(ref)] === null ? refFile(ref) : ref))).forEach((name) => process.stderr.write(`runtime: ${name} absent at ${baseRef}, omitted from the bundle\n`));
  const refs = allRefs.filter((ref) => !omitted.includes(ref));
  return { bundle: contextBundle(refs, read), refs: refs.length };
}

/** Builds the bundle for `--role` in `--phase` and writes it to `--out` only once every ref resolved. */
function contextCommand(flags) {
  if (typeof flags.role !== 'string' || typeof flags.phase !== 'string' || typeof flags.out !== 'string') fail('--role <agent|orchestrator>, --phase <phase> and --out <file> required');
  const { bundle, refs } = buildContext(flags);
  fs.writeFileSync(flags.out, bundle, 'utf8');
  return { out: flags.out, refs, bytes: Buffer.byteLength(bundle) };
}

/** The default ceilings file of `context-check`. */
const CONTEXT_CEILINGS_FILE = '.asd/project/context-ceilings.json';
/** Percent above the measured size a seeded ceiling sits. */
const CONTEXT_HEADROOM_PERCENT = 10;
/** A ceiling key naming a context bundle, `<role>@<phase>`; any other key is a repo-relative file. */
const CONTEXT_BUNDLE_KEY = /^([a-z0-9-]+)@([a-z]+(?:-[a-z]+)*)$/;
/** Maximum aggregate size of the canonical standalone skills in LF-normalized UTF-8 bytes. */
const CAP_STANDALONE_SKILLS_BYTES = 62351;

/** Repo-relative canonical standalone skill files, excluding phase shims. */
function standaloneSkillFiles(repoRoot = path.join(__dirname, '..')) {
  return fs.readdirSync(path.join(repoRoot, '.asd', 'skills'))
    .filter((name) => !name.startsWith('asd-phase-')).sort()
    .map((name) => `.asd/skills/${name}/SKILL.md`);
}

/** Aggregate LF-normalized UTF-8 bytes of the standalone skills. */
function standaloneSkillBytes(repoRoot = path.join(__dirname, '..')) {
  return standaloneSkillFiles(repoRoot).reduce((sum, file) => {
    const text = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    return sum + Buffer.byteLength(text.replace(/\r\n/g, '\n'));
  }, 0);
}

/** Every `<role>@<phase>` the grant table gives a bundle: each role it names in each phase of every workflow definition, the `*` rows being role defaults, not a phase. */
function contextBundleKeys() {
  const rows = grantRows(fs.readFileSync(path.join(__dirname, 'rules', 'providers.md'), 'utf8'));
  const phases = [...new Set(workflowNames().flatMap((name) => loadWorkflow(name).phases))];
  return [...new Set(rows.map((row) => row.role))].flatMap((role) => phases.filter((phase) => rows.some((row) => row.role === role && (row.phase === '*' || row.phase === phase))).map((phase) => `${role}@${phase}`));
}

/** The bytes a ceiling `key` measures: a bundle's size, or a repo file's, 0 when absent. */
function contextSize(key) {
  const bundle = CONTEXT_BUNDLE_KEY.exec(key);
  if (bundle !== null) return Buffer.byteLength(buildContext({ role: bundle[1], phase: bundle[2] }).bundle);
  const file = path.join(__dirname, '..', key);
  return fs.existsSync(file) ? fs.statSync(file).size : 0;
}

/** The ceilings object in `file`: key to positive integer bytes; an absent or malformed file fails. */
function readCeilings(file) {
  if (!fs.existsSync(file)) fail(`ceilings file not found: ${file}`);
  let ceilings;
  try {
    ceilings = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    fail(`${file} unreadable: ${error.message}`);
  }
  if (!ceilings || typeof ceilings !== 'object' || Array.isArray(ceilings) || Object.values(ceilings).some((bytes) => !Number.isInteger(bytes) || bytes < 1)) fail(`${file} must be an object of key to positive integer bytes`);
  return ceilings;
}

/** The project rules files and reliability checklist present, repo-relative: each needs a ceiling key. */
function contextProjectFiles() {
  const dir = path.join(__dirname, 'project');
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => /^custom-.+-rules\.md$/.test(name) || name === 'reliability-checklist.md') : [];
  return names.map((name) => `.asd/project/${name}`);
}

/** Writes `file` with a ceiling per project rules file and reliability checklist present, plus per bundle key with `flags.bundles`, each the current size plus `CONTEXT_HEADROOM_PERCENT` rounded up; an existing `file` keeps every key and value and gains only the missing keys, so a seed never raises or lowers a ceiling. */
function seedCeilings(flags, file) {
  const existing = fs.existsSync(file) ? readCeilings(file) : {};
  const keys = contextProjectFiles().concat(flags.bundles === true ? contextBundleKeys() : []).filter((key) => !(key in existing)).sort();
  const added = Object.fromEntries(keys.map((key) => [key, Math.max(1, Math.ceil(contextSize(key) * (100 + CONTEXT_HEADROOM_PERCENT) / 100))]));
  fs.writeFileSync(file, `${JSON.stringify({ ...existing, ...added }, null, 2)}\n`, 'utf8');
  return { out: file, keys: keys.length };
}

/** `context-check`: reports exceeded ceilings and project files with no ceiling, or seeds the file with `--seed`. */
function contextCheckCommand(flags) {
  const file = typeof flags.ceilings === 'string' ? flags.ceilings : path.join(__dirname, '..', CONTEXT_CEILINGS_FILE);
  if (flags.seed === true) return seedCeilings(flags, file);
  if (flags.bundles !== undefined) fail('--bundles applies to --seed only');
  const ceilings = readCeilings(file);
  const over = Object.entries(ceilings).map(([key, ceiling]) => ({ key, bytes: contextSize(key), ceiling })).filter((entry) => entry.bytes > entry.ceiling);
  const bytes = standaloneSkillBytes();
  if (bytes > CAP_STANDALONE_SKILLS_BYTES) over.push({ key: 'standalone-skills', bytes, ceiling: CAP_STANDALONE_SKILLS_BYTES });
  const unbounded = contextProjectFiles().filter((key) => !(key in ceilings)).map((key) => ({ key, bytes: contextSize(key), ceiling: null }));
  return { over: over.concat(unbounded) };
}

/** Reads one PR's check state as `pass`, `pending`, `fail` or `none`, in `repo` (`[<host>/]<owner>/<repo>`) when given, else the `gh` default; any other `gh` failure, unparseable or non-array output included, throws. */
function readChecks(pr, repo) {
  const result = spawnSync('gh', ['pr', 'checks', String(pr), ...(repo === undefined ? [] : ['-R', repo]), '--json', 'bucket'], { encoding: 'utf8', timeout: CHECKS_READ_TIMEOUT_MS, windowsHide: true });
  if (result.error) fail(`gh pr checks ${pr} failed: ${result.error.message}`);
  if (/no checks reported/.test(result.stderr || '')) return 'none';
  let rows = null;
  try {
    rows = JSON.parse(result.stdout);
  } catch (error) {
    fail(`gh pr checks ${pr} failed: ${error.message}; ${(result.stderr || '').trim()}`);
  }
  if (!Array.isArray(rows)) fail(`gh pr checks ${pr} failed: output is not a check array`);
  if (rows.length === 0) return 'none';
  const buckets = rows.map((row) => row.bucket);
  if (buckets.some((bucket) => CHECK_FAIL_BUCKETS.includes(bucket))) return 'fail';
  return buckets.includes('pending') ? 'pending' : 'pass';
}

/** Polls `read` until checks settle: `fail` and `pass` return at once, `none` past the grace and `pending` past the limit give up. `read`, `sleep` and `now` are injected so the bounds stay deterministic. */
async function waitForChecks({ read, sleep, now }) {
  const start = now();
  for (;;) {
    const state = read();
    const elapsed = now() - start;
    if (state === 'fail' || state === 'pass') return state;
    if (state === 'none' && elapsed >= CHECKS_GRACE_MS) return 'none';
    if (state === 'pending' && elapsed >= CHECKS_LIMIT_MS) return 'timeout';
    await sleep(CHECKS_POLL_MS);
  }
}

/** Test globs used when `commands.yaml` sets no `test_paths`. */
const DEFAULT_TEST_PATHS = '**/test/**, **/tests/**, **/__tests__/**, **/spec/**, **/*.test.*, **/*.spec.*, **/*_test.*, **/test_*.*';
/** Paths no line delta counts: sprint files and the generated provider views. */
const DELTA_EXCLUDED_GLOBS = ['.asd/sprints/**', '.claude/agents/**', '.claude/skills/**', '.claude/hooks/**', '.codex/agents/**', '.codex/hooks/**', '.agents/skills/**'];
/** Net test lines above which, when they also exceed the other net lines, the close needs a written allowance. */
const TEST_ALLOWANCE_LINES = 200;

/** The scalar value of one top-level `key:` line of a `commands.yaml`, or null when the key is absent; an empty or nested value fails. */
function commandsScalar(text, key) {
  const line = text.split(/\r?\n/).find((candidate) => candidate.startsWith(`${key}:`));
  if (line === undefined) return null;
  const value = yamlScalar(line.slice(key.length + 1).trim(), `commands.yaml ${key}`);
  if (value === '') fail(`commands.yaml ${key} must be a non-empty scalar`);
  return value;
}

/** `{test, other, allowance_required}` line counts of `git diff --numstat -z -M <base>...HEAD`: a path matching a `test_paths` glob of `commandsFile` (else `DEFAULT_TEST_PATHS`) counts as test, any other as other, excluded paths not at all; net is added minus removed, and an allowance is required when test net exceeds `TEST_ALLOWANCE_LINES` and the other net. */
function testDelta(base, commandsFile) {
  const explicit = typeof commandsFile === 'string';
  const file = explicit ? commandsFile : path.join(__dirname, 'project', 'commands.yaml');
  if (explicit && !fs.existsSync(file)) fail(`--commands ${file} not found`);
  const configured = fs.existsSync(file) ? commandsScalar(fs.readFileSync(file, 'utf8'), 'test_paths') : null;
  const tests = (configured || DEFAULT_TEST_PATHS).split(',').map((glob) => globRegex(glob.trim()));
  const excluded = DELTA_EXCLUDED_GLOBS.map(globRegex);
  const delta = { test: { added: 0, removed: 0 }, other: { added: 0, removed: 0 } };
  numstatEntries(runGit(['diff', '--numstat', '-z', '-M', `${gitRef(base, '--base')}...HEAD`])).filter((entry) => !excluded.some((pattern) => pattern.test(entry.file))).forEach((entry) => {
    const side = delta[tests.some((pattern) => pattern.test(entry.file)) ? 'test' : 'other'];
    side.added += entry.added || 0;
    side.removed += entry.deleted || 0;
  });
  const [test, other] = [delta.test, delta.other].map((side) => ({ ...side, net: side.added - side.removed }));
  return { test, other, allowance_required: test.net > TEST_ALLOWANCE_LINES && test.net > other.net };
}

/** `{start, end}` line range of the one `## <name>` section of a test plan's `lines`, its body after the heading up to the next `## ` heading; null when absent, several fail. */
function planSection(lines, name, refuse = fail) {
  const starts = lines.flatMap((line, index) => (new RegExp(`^## ${name}\\b`).test(line) ? [index + 1] : []));
  if (starts.length > 1) refuse(`test-plan has ${starts.length} ## ${name} sections at lines ${starts.join(', ')}`);
  if (starts.length === 0) return null;
  const next = lines.findIndex((line, index) => index >= starts[0] && /^## /.test(line));
  return { start: starts[0], end: next === -1 ? lines.length : next };
}

/** Fails unless the test plan's `lines` (named `source` in messages) hold an `Added tests` section whose every table, a run of lines from a line opening with a pipe to the next blank line, has a header and a well-formed separator, no line without a leading pipe, no row whose cell count differs from the header's, and, when it has a data row, a `Gap proof` column that is non-empty and opens with no `{{` template placeholder in every row; text outside a table is free. */
function checkGapProof(lines, source, refuse) {
  const section = planSection(lines, 'Added tests', refuse);
  if (section === null) refuse(`${source} has no ## Added tests section`);
  lines.slice(section.start, section.end).join('\n').split(/\n[ \t]*\n/).forEach((paragraph) => {
    const paragraphLines = paragraph.trim().split('\n');
    const start = paragraphLines.findIndex((line) => line.trim().startsWith('|'));
    if (start === -1) return;
    const run = paragraphLines.slice(start);
    if (run.some((line) => !line.trim().startsWith('|'))) refuse(`${source} Added tests table row lacks a leading pipe`);
    const [header, separator, ...rows] = run.map(tableCells);
    if (separator === undefined || separator.length !== header.length || !separator.every((cell) => /^:?-+:?$/.test(cell))) refuse(`${source} Added tests table separator malformed`);
    if (rows.some((cells) => cells.length !== header.length)) refuse(`${source} Added tests row cell count differs from the header's ${header.length}`);
    if (rows.length === 0) return;
    const column = header.indexOf('Gap proof');
    if (column === -1) refuse(`${source} Added tests table has rows and no Gap proof column`);
    if (rows.some((cells) => !cells[column])) refuse(`${source} Added tests row has an empty Gap proof cell`);
    if (rows.some((cells) => cells[column].startsWith('{{'))) refuse(`${source} Added tests row has an unresolved {{…}} Gap proof placeholder`);
  });
}

/** Test-plan `lines` with the `Suite run` `- Line delta:` line set to `delta`'s counts, replacing an existing one else appended after the section's last non-empty line; fails when an allowance is required and `Suite run` has no non-empty `- Allowance:` line. */
function setLineDelta(lines, delta, refuse) {
  const section = planSection(lines, 'Suite run', refuse);
  if (section === null) refuse('test-plan has no ## Suite run section');
  const body = lines.slice(section.start, section.end);
  if (delta.allowance_required && !body.some((line) => /^[ \t]*-[ \t]+Allowance:[ \t]*(?!\{\{)\S/.test(line))) refuse(`test lines net ${delta.test.net} exceeds ${TEST_ALLOWANCE_LINES} and the other lines' net ${delta.other.net}: Suite run needs a non-empty "- Allowance:" line`);
  const side = (counts) => `+${counts.added}/\u2212${counts.removed} (net ${counts.net})`;
  const line = `- Line delta: tests ${side(delta.test)}; other ${side(delta.other)}`;
  const existing = body.findIndex((candidate) => /^[ \t]*-[ \t]+Line delta:/.test(candidate));
  if (existing !== -1) return lines.map((candidate, index) => (index === section.start + existing ? line : candidate));
  const last = body.reduce((found, candidate, index) => (candidate.trim() === '' ? found : index), -1);
  return [...lines.slice(0, section.start + last + 1), line, ...lines.slice(section.start + last + 1)];
}

/** Due accepted-debt rows `{file, state, date}` of a stubs table: a Reason opening `(accepted-debt)` that has no `review <date>:`, a date not a real calendar date, or a date before `today` (`YYYY-MM-DD`). */
function stubsDue(markdown, today) {
  const due = [];
  markdown.split(/\r?\n/).filter((line) => line.trim().startsWith('|')).forEach((line) => {
    const [, file, reason] = tableCells(line);
    if (reason === undefined || !reason.startsWith('(accepted-debt)')) return;
    const stated = /^\(accepted-debt\)\s+review\s+([^\s:]+):/.exec(reason);
    if (stated === null) return due.push({ file, state: 'missing', date: null });
    const [, date] = stated;
    const [year, month, day] = date.split('-').map(Number);
    const calendar = new Date(Date.UTC(year, month - 1, day));
    const isReal = /^\d{4}-\d{2}-\d{2}$/.test(date) && calendar.getUTCFullYear() === year && calendar.getUTCMonth() === month - 1 && calendar.getUTCDate() === day;
    if (!isReal) due.push({ file, state: 'invalid', date });
    else if (date < today) due.push({ file, state: 'expired', date });
  });
  return due;
}

/** `stubs-due`: `{due}` of the stubs table at `--stubs`, judged against `--today` (default the local date). */
function stubsDueCommand(flags) {
  if (typeof flags.stubs !== 'string') fail('--stubs <path> required');
  const now = new Date();
  const today = flags.today === undefined ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}` : flags.today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) fail('--today must be YYYY-MM-DD');
  return { due: stubsDue(fs.readFileSync(flags.stubs, 'utf8'), today) };
}

/** Fills the second cell of the requested row in the one Entry log section. */
function fillHeadAnalysed(lines, entry, head, refuse) {
  const section = planSection(lines, 'Entry log', refuse);
  if (section === null) refuse('test-plan has no ## Entry log section');
  const body = lines.slice(section.start, section.end);
  const [header, separator] = body.filter((line) => line.trim().startsWith('|')).slice(0, 2).map(tableCells);
  if (header?.[0] !== 'Entry' || header[1] !== 'HEAD analysed' || !header.includes('Scope') || !separator ||
      separator.length !== header.length || !separator.every((cell) => /^:?-+:?$/.test(cell))) {
    refuse('Entry log table header or separator malformed');
  }
  const row = new RegExp(`^(\\s*\\|[ \\t]*${entry}[ \\t]*\\|)[^|]*(\\|.*)$`);
  const rows = body.flatMap((line, index) => (row.test(line) ? [index] : []));
  if (rows.length !== 1) refuse(`test plan holds ${rows.length} Entry log rows for entry ${entry}, expected 1`);
  const index = section.start + rows[0];
  if (tableCells(lines[index]).length !== header.length) refuse(`Entry log row for entry ${entry} has the wrong cell count`);
  return lines.map((line, at) => (at === index ? line.replace(row, `$1 ${head} $2`) : line));
}

/** Tags only record-validation failures with the repair target, leaving CLI and I/O failures on the normal error path. */
function closeRefusal(file, check) {
  return (cause) => {
    throw Object.assign(new Error(cause), { refusal: { file, check, cause } });
  };
}

/** Closes an impl-test entry: fills its `Entry log` `HEAD analysed` with the current short HEAD and appends `--line`, dated `now`, to the decisions log; every close checks the `Added tests` gap proofs of the live plan and of the `test-plan.entry-NN.md` segment its re-entry rotated (NN the prior entry), and `--green --base <ref>` also records the `Suite run` line delta. All inputs are validated before either file is written. */
function implTestClose(flags, now = new Date()) {
  const missing = ['test-plan', 'entry', 'decisions', 'line'].filter((name) => typeof flags[name] !== 'string');
  if (missing.length > 0) fail(`impl-test-close requires ${missing.map((name) => `--${name}`).join(', ')}`);
  if (!/^[1-9]\d*$/.test(flags.entry)) fail('--entry <positive integer> required');
  if (flags.line.trim() === '' || /[\r\n]/.test(flags.line)) fail('--line must be one non-empty line');
  if (flags.green === true && typeof flags.base !== 'string') fail('--green requires --base <ref>');
  if (flags.green !== true && (flags.base !== undefined || flags.commands !== undefined)) fail('--base and --commands apply with --green only');
  const head = runGit(['rev-parse', '--short=8', 'HEAD']).trim();
  const file = flags['test-plan'];
  const text = fs.readFileSync(file, 'utf8');
  const lines = fillHeadAnalysed(text.split(/\r?\n/), flags.entry, head, closeRefusal(file, 'Entry log'));
  checkGapProof(lines, path.basename(file), closeRefusal(file, 'Added tests'));
  if (Number(flags.entry) > 1) {
    const segment = `${file.replace(/\.md$/, '')}.entry-${String(Number(flags.entry) - 1).padStart(2, '0')}.md`;
    let previous;
    try {
      previous = fs.readFileSync(segment, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (previous !== undefined) checkGapProof(previous.split(/\r?\n/), path.basename(segment), closeRefusal(segment, 'Added tests'));
  }
  const updated = flags.green === true ? setLineDelta(lines, testDelta(flags.base, flags.commands), closeRefusal(file, 'Suite run')) : lines;
  const plan = updated.join(text.includes('\r\n') ? '\r\n' : '\n');
  const log = fs.readFileSync(flags.decisions, 'utf8');
  fs.writeFileSync(file, plan, 'utf8');
  fs.appendFileSync(flags.decisions, `${log === '' || log.endsWith('\n') ? '' : '\n'}- ${now.toISOString().slice(0, 10)} — ${flags.line}\n`, 'utf8');
  return { entry: Number(flags.entry), head };
}

const DESIGN_KEY_LINE = /^([A-Za-z0-9_.-]+):(?: +(.*))?$/;
const CONFIG_KEY_LINE = /^([A-Za-z0-9_.-]+|"(?:[^"\\]|\\.)*"|'(?:[^']|'')*'):(?: +(.*))?$/;
const CONFIG_VALUES = / +# *([a-z][\w-]*(?: +\| +[a-z][\w-]*)+)(?: *;| *$)/;
const YAML_PLAIN_FORBIDDEN_START = /^[[{&*!|>%@`]/;
/** Reads one quoted or plain YAML scalar and rejects unsupported constructs. */
function yamlScalar(rest, where) {
  if (/^["']/.test(rest)) {
    const quoted = rest[0] === '"' ? /^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/.exec(rest) : /^'((?:[^']|'')*)'\s*(?:#.*)?$/.exec(rest);
    if (!quoted) fail(`${where}: unterminated or trailing-text quoted scalar`);
    if (rest[0] === "'") return quoted[1].replace(/''/g, "'");
    try {
      return JSON.parse(`"${quoted[1]}"`);
    } catch (error) {
      return fail(`${where}: unsupported escape in quoted scalar`);
    }
  }
  if (YAML_PLAIN_FORBIDDEN_START.test(rest)) fail(`${where}: unsupported YAML (flow collection, anchor, tag or block scalar); only nested maps of scalars are supported`);
  return rest.replace(/\s+#.*$/, '').trim();
}

function scalarMapSyntaxIssue(rawLine, match, indent, expectedIndent) {
  if (/^ *\t/.test(rawLine)) return 'tab indentation is not valid YAML';
  if (!match) return 'unsupported YAML; expected "key: value" or "key:" (nested maps of scalars only)';
  if (indent > expectedIndent) return 'unexpected indentation (multi-line scalar or unsupported construct)';
  if (indent !== expectedIndent) return 'inconsistent indentation';
  return null;
}

/** Scans the block mappings and single-line scalars shared by project config and design tokens. */
function scalarMap(lines, file, firstLine, keyLine, onIssue) {
  const entries = [];
  const stack = [{ indent: 0, path: [], keys: new Set() }];
  let pending = null;
  let skippedIndent = Infinity;
  for (const [index, rawLine] of lines.entries()) {
    const line = index + firstLine;
    const where = `${file}:${line}`;
    const trimmed = rawLine.trim();
    if (trimmed === '' || trimmed.startsWith('#')) continue;
    const indent = rawLine.length - rawLine.trimStart().length;
    if (indent > skippedIndent) continue;
    skippedIndent = Infinity;
    if (pending && indent > pending.indent) {
      pending.entry.kind = 'map';
      stack.push({ indent, path: pending.entry.path, keys: new Set() });
    }
    pending = null;
    while (indent < stack[stack.length - 1].indent) stack.pop();
    const frame = stack[stack.length - 1];
    const match = keyLine.exec(trimmed);
    const issue = (parts, reason, duplicate = false) => onIssue({ path: parts.join('.') || '<root>', line, reason, duplicate });
    const structuralError = scalarMapSyntaxIssue(rawLine, match, indent, frame.indent);
    if (structuralError !== null) {
      const key = /^([A-Za-z0-9_.-]+)(?=[:\s]|$)/.exec(trimmed);
      issue(key ? [...frame.path, key[1]] : frame.path, structuralError);
      skippedIndent = indent;
      continue;
    }
    let key;
    try {
      key = yamlScalar(match[1], where);
    } catch (error) {
      issue(frame.path, error.message.slice(where.length + 2));
      skippedIndent = indent;
      continue;
    }
    const keyPath = [...frame.path, key];
    if (frame.keys.has(key)) issue(keyPath, `duplicate key "${key}"`, true);
    frame.keys.add(key);
    const rest = (match[2] || '').trim();
    const entry = { path: keyPath, line, raw: rest, kind: 'invalid' };
    entries.push(entry);
    if (rest === '' || rest.startsWith('#')) {
      entry.kind = 'empty';
      pending = { indent, entry };
      continue;
    }
    try {
      entry.value = yamlScalar(rest, where);
      entry.kind = 'scalar';
    } catch (error) {
      issue(keyPath, error.message.slice(where.length + 2));
    }
  }
  return entries;
}

/** Extracts design token values without relaxing the front-matter checks. */
function designLeaves(text, file) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  if (lines[0].trimEnd() !== '---') fail(`${file}:1: front matter must open with ---`);
  const close = lines.findIndex((line, index) => index > 0 && line.trimEnd() === '---');
  if (close === -1) fail(`${file}: front matter is not closed with ---`);
  return scalarMap(lines.slice(1, close), file, 2, DESIGN_KEY_LINE, ({ line, reason }) => fail(`${file}:${line}: ${reason}`))
    .filter((entry) => entry.kind === 'scalar')
    .map((entry) => ({ path: entry.path.join('.'), segments: entry.path, value: entry.value, line: entry.line }));
}

function configEntries(text, file, onIssue) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);
  const first = lines.findIndex((line) => !/^\s*(?:#.*)?$/.test(line));
  let last = lines.length - 1;
  while (last > first && /^\s*(?:#.*)?$/.test(lines[last])) last -= 1;
  if (lines[first]?.trimEnd() === '---') lines[first] = '';
  if (lines[last]?.trimEnd() === '...') lines[last] = '';
  return scalarMap(lines, file, 1, CONFIG_KEY_LINE, onIssue);
}

function configValueIssue(field, entry) {
  if (entry.kind === 'invalid') return null;
  if (field.kind === 'map') return entry.kind === 'map' ? null : 'expected a mapping';
  if (entry.kind !== 'scalar') return 'expected an explicit scalar value';
  const options = CONFIG_VALUES.exec(field.raw);
  if (options) {
    const values = options[1].split(/ +\| +/);
    return values.includes(entry.value) ? null : `expected one of: ${values.join(', ')}`;
  }
  const quoted = /^["']/.test(entry.raw);
  if (!/^["']/.test(field.raw) && /^\d+$/.test(field.value)) return !quoted && /^\+?\d+$/.test(entry.value) && Number.isSafeInteger(Number(entry.value)) ? null : 'expected a non-negative integer';
  const plainNonString = /^(?:~|null|true|false|[+-]?(?:0x[\da-f]+|0o[0-7]+|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?|\.inf)|\.nan)$/i;
  if (!quoted && (plainNonString.test(entry.value) || /:(?:\s|$)|^[-?:](?:\s|$)/.test(entry.value))) return 'expected a string scalar';
  return entry.value === '' && field.value !== '' ? 'expected a non-empty string' : null;
}

/** Returns installed config metadata if present, rejecting links and other unexpected path types below the repo root. */
function projectConfigStat(repoRoot) {
  for (const relative of ['.asd', '.asd/project']) {
    const entry = fs.lstatSync(path.join(repoRoot, relative), { throwIfNoEntry: false });
    if (!entry) return undefined;
    if (!entry.isDirectory()) throw new Error(`${relative} must be a real directory (symlinks and junctions are rejected)`);
  }
  const relative = '.asd/project/config.yaml';
  const entry = fs.lstatSync(path.join(repoRoot, relative), { throwIfNoEntry: false });
  if (entry && !entry.isFile()) throw new Error(`${relative} must be a regular file (symlinks are rejected)`);
  return entry;
}

/** Reports config errors without setting values. The invoked repo path keeps links visible to the installed-config guard. */
function configCheckCommand(flags, repoRoot) {
  const template = path.join(__dirname, 'templates', 't_config.yaml');
  const config = flags.config ?? path.join(repoRoot, '.asd', 'project', 'config.yaml');
  const hasInput = flags.config !== undefined || projectConfigStat(repoRoot) !== undefined;
  const schema = configEntries(fs.readFileSync(template, 'utf8'), template, ({ path, line, reason }) => fail(`${template}:${line}: ${path}: ${reason}`));
  const required = new Map(schema.map((field) => [JSON.stringify(field.path), field]));
  const mockupFormatKey = JSON.stringify(['project', 'mockup_format']);
  const legacyMockupKey = JSON.stringify(['project', 'claude_design']);
  const legacyMockupField = { kind: 'scalar', raw: 'disabled # enabled | disabled' };
  const seen = new Set();
  const duplicates = new Set();
  const invalid = [];
  let source = '';
  try {
    if (hasInput) source = fs.readFileSync(config === '-' ? 0 : config, 'utf8');
  } catch (error) {
    if (config === '-' || error.code !== 'ENOENT') throw error;
  }
  for (const entry of configEntries(source, config, ({ path, line, reason, duplicate }) => {
    if (duplicate) duplicates.add(path);
    else invalid.push({ path, line, reason });
  })) {
    const identity = JSON.stringify(entry.path);
    const field = identity === legacyMockupKey ? legacyMockupField : required.get(identity);
    if (!field) continue;
    const key = entry.path.join('.');
    if (seen.has(identity)) duplicates.add(key);
    seen.add(identity);
    const reason = configValueIssue(field, entry);
    if (reason !== null) invalid.push({ path: key, line: entry.line, reason });
    else if (key === 'git.ai_attribution' && entry.value === 'disabled' && require('./sync.js').aiAttributionFromConfig(source) !== 'disabled') {
      invalid.push({ path: key, line: entry.line, reason: 'use unquoted ai_attribution: disabled under the plain git: mapping' });
    }
  }
  const missing = [...required]
    .filter(([identity, field]) => field.kind !== 'map' && !seen.has(identity)
      && !(identity === mockupFormatKey && seen.has(legacyMockupKey)))
    .map(([, field]) => field.path.join('.'));
  return { ok: missing.length === 0 && duplicates.size === 0 && invalid.length === 0, missing, duplicates: [...duplicates], invalid };
}

/** The flags each command reads; `commit-check`, `attribution-check` and `memory-check` reject their own extras instead. */
const COMMAND_FLAGS = {
  'manifest-digest': ['manifest'],
  'emit-manifest': ['files', 'out', 'phase', 'reviewer', 'base', 'head', 'full-files', 'full-base', 'snapshot', 'rename-map', 'custom-rules', 'test-plan', 'iteration', 'wave', 'self-hosting', 'checklist', 'base-ref', 'scope-only'],
  'validate-ledger': ['manifest', 'ledger', 'findings'],
  'persist-review': ['in', 'out-dir', 'phase', 'reviewer', 'late', 'manifest', 'floor', 'memory-baseline'],
  'review-memory-baseline': ['reviewer'],
  'external-preflight': ['input'],
  'external-record-failure': ['input'],
  'route-task': ['input'],
  'defect-stalemate': ['plan'],
  'impl-test-close': ['test-plan', 'entry', 'decisions', 'line', 'green', 'base', 'commands'],
  'test-delta': ['base', 'commands'],
  'stubs-due': ['stubs', 'today'],
  'config-check': ['config'],
  'design-tokens': ['design', 'html', 'shared'],
  'html-assets': ['mode', 'sprint', 'html', 'design'],
  'draft-snapshot': ['files', 'out', 'previous'],
  'review-waves': ['files', 'division', 'out', 'base', 'head', 'rename-map', 'single'],
  'wave-files': ['waves', 'wave', 'head', 'files', 'out', 'nul'],
  'retro-candidates': ['sprints', 'backlog', 'self-hosting'],
  'scratch-dir': [],
  'rotate-decisions': ['sprint', 'to'],
  'review-state-check': ['state'],
  'record-verdicts': ['state', 'phase', 'iteration', 'verdict'],
  'latch-refresh': ['state', 'sprint-dir'],
  'checklist-hits': ['checklist', 'sprint-dir'],
  section: ['file', 'heading'],
  context: ['role', 'phase', 'out', 'base-ref'],
  'context-check': ['ceilings', 'seed', 'bundles'],
  'agent-liveness': ['agents', 'interval', 'budget-min', 'returns'],
  'timing-summary': ['ledger', 'archive'],
  'suite-git-check': [],
  'checks-wait': ['pr', 'repo'],
  timing: ['ledger', 'create', 'close', 'open', 'outcome', 'kind', 'parent', 'context', 'attrs'],
  'timing-recover': ['ledger'],
};

/** Warns on stderr for each parsed flag the command does not read; the command still runs. */
function warnIgnoredFlags(command, flags) {
  Object.keys(flags).filter((name) => !COMMAND_FLAGS[command].includes(name)).forEach((name) => process.stderr.write(`runtime: ignored flag --${name}\n`));
}

function parseFlagArgs(argv, booleanFlags, mergeAttrs = false) {
  const bools = booleanFlags || [];
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    if (!argv[i].startsWith('--')) fail('flags require values');
    const name = argv[i].slice(2);
    const repeated = Object.prototype.hasOwnProperty.call(out, name);
    const merge = repeated && mergeAttrs && name === 'attrs';
    if (repeated && !merge) process.stderr.write(`runtime: flag --${name} given more than once, the last value wins\n`);
    if (bools.includes(name)) { out[name] = true; continue; }
    if (argv[i + 1] === undefined) fail('flags require values');
    out[name] = merge ? `${out[name]};${argv[i + 1]}` : argv[i + 1];
    i += 1;
  }
  return out;
}

function inputJson(flags) {
  if (typeof flags.input !== 'string') fail('--input <path|-> required');
  return JSON.parse(flags.input === '-' ? fs.readFileSync(0, 'utf8') : fs.readFileSync(flags.input, 'utf8'));
}

async function main(argv) {
  const command = argv[2];
  if (command === 'timing' || command === 'timing-recover') return timingCommand(command, argv.slice(3));
  if (command === 'commit-check') return commitCheckCommand(argv.slice(3));
  if (command === 'attribution-check') return attributionCheckCommand(argv.slice(3));
  const flags = parseFlagArgs(argv.slice(3), ['self-hosting', 'late', 'single', 'seed', 'bundles', 'green', 'scope-only', 'nul', 'shared']);
  if (Object.prototype.hasOwnProperty.call(COMMAND_FLAGS, command)) warnIgnoredFlags(command, flags);
  if (command === 'config-check') {
    const repoRoot = path.resolve(path.dirname(argv[1]), '..');
    const result = configCheckCommand(flags, repoRoot);
    process.stdout.write(JSON.stringify(result) + '\n');
    return result.ok ? 0 : 1;
  }
  if (command === 'manifest-digest') {
    process.stdout.write(coverageManifestDigest(JSON.parse(fs.readFileSync(flags.manifest, 'utf8'))) + '\n');
    return 0;
  }
  if (command === 'emit-manifest') {
    process.stdout.write(JSON.stringify(emitManifestCommand(flags)) + '\n');
    return 0;
  }
  if (command === 'validate-ledger') {
    const result = validateCoverageLedger(JSON.parse(fs.readFileSync(flags.manifest, 'utf8')), ledgerFromText(fs.readFileSync(flags.ledger, 'utf8')), JSON.parse(fs.readFileSync(flags.findings, 'utf8')));
    process.stdout.write(JSON.stringify(result) + '\n');
    return 0;
  }
  if (command === 'review-memory-baseline') {
    process.stdout.write(JSON.stringify({ reviewer: flags.reviewer, hits: reviewMemoryHits(flags.reviewer).map(({ id }) => id) }) + '\n');
    return 0;
  }
  if (command === 'persist-review') {
    if (typeof flags.in !== 'string' || typeof flags['out-dir'] !== 'string') fail('--in <path> and --out-dir <iteration dir> required');
    const result = persistReview({ phase: flags.phase, reviewer: flags.reviewer, text: fs.readFileSync(flags.in, 'utf8'), outDir: flags['out-dir'], late: flags.late === true, manifest: flags.manifest, floor: flags.floor, memoryBaseline: flags['memory-baseline'] });
    process.stdout.write(JSON.stringify(result) + '\n');
    return 0;
  }
  if (command === 'external-preflight') {
    const result = externalPreflight(inputJson(flags));
    process.stdout.write(JSON.stringify(result) + '\n');
    return result.status === 'local-ready' ? 0 : 1;
  }
  if (command === 'external-record-failure') {
    process.stdout.write(JSON.stringify(recordExternalFailure(inputJson(flags))) + '\n');
    return 0;
  }
  if (command === 'route-task') {
    process.stdout.write(JSON.stringify(routeTask(inputJson(flags))) + '\n');
    return 0;
  }
  if (command === 'defect-stalemate') {
    if (typeof flags.plan !== 'string') fail('--plan <path> required');
    process.stdout.write(JSON.stringify(defectStalemate(fs.readFileSync(flags.plan, 'utf8'))) + '\n');
    return 0;
  }
  if (command === 'memory-check') {
    const violations = memoryCheck(flags);
    process.stdout.write(JSON.stringify(violations) + '\n');
    return violations.length === 0 ? 0 : 1;
  }
  if (command === 'impl-test-close') {
    try {
      process.stdout.write(JSON.stringify(implTestClose(flags)) + '\n');
    } catch (error) {
      if (error.refusal) process.stdout.write(JSON.stringify({ refusal: error.refusal }) + '\n');
      throw error;
    }
    return 0;
  }
  if (command === 'test-delta') {
    process.stdout.write(JSON.stringify(testDelta(flags.base, flags.commands)) + '\n');
    return 0;
  }
  if (command === 'stubs-due') {
    process.stdout.write(JSON.stringify(stubsDueCommand(flags)) + '\n');
    return 0;
  }
  if (command === 'design-tokens') {
    const { designTokensCommand } = require('./skills/asd-design-system/html-assets.js');
    process.stdout.write(JSON.stringify(designTokensCommand(flags, designLeaves)) + '\n');
    return 0;
  }
  if (command === 'html-assets') {
    const { htmlAssetsCommand } = require('./skills/asd-design-system/html-assets.js');
    process.stdout.write(JSON.stringify(htmlAssetsCommand(flags, path.resolve(path.dirname(argv[1]), '..'), designLeaves)) + '\n');
    return 0;
  }
  if (command === 'draft-snapshot') {
    if (typeof flags.files !== 'string' || typeof flags.out !== 'string') fail('--files <path> and --out <iteration dir> required');
    process.stdout.write(draftSnapshot(readFileList(flags.files), flags.out, flags.previous).map((file) => `${file}\n`).join(''));
    return 0;
  }
  if (command === 'review-waves') {
    process.stdout.write(JSON.stringify(reviewWavesCommand(flags)) + '\n');
    return 0;
  }
  if (command === 'wave-files') {
    process.stdout.write(JSON.stringify(waveFilesCommand(flags)) + '\n');
    return 0;
  }
  if (command === 'retro-candidates') {
    if (typeof flags.sprints !== 'string' || typeof flags.backlog !== 'string') fail('--sprints <dir> and --backlog <path> required');
    process.stdout.write(JSON.stringify(retroCandidates(flags.sprints, flags.backlog, flags['self-hosting'] === true)) + '\n');
    return 0;
  }
  if (command === 'scratch-dir') {
    process.stdout.write(`${scratchDir()}\n`);
    return 0;
  }
  if (command === 'rotate-decisions') {
    process.stdout.write(JSON.stringify(rotateDecisions(flags)) + '\n');
    return 0;
  }
  if (command === 'review-state-check') {
    process.stdout.write(JSON.stringify(reviewStateCheck(flags)) + '\n');
    return 0;
  }
  if (command === 'record-verdicts') {
    process.stdout.write(JSON.stringify(recordVerdicts(flags)) + '\n');
    return 0;
  }
  if (command === 'latch-refresh') {
    process.stdout.write(JSON.stringify(latchRefresh(flags)) + '\n');
    return 0;
  }
  if (command === 'checklist-hits') {
    process.stdout.write(JSON.stringify(checklistHits(flags)) + '\n');
    return 0;
  }
  if (command === 'section' || command === 'context') {
    try {
      process.stdout.write(command === 'section' ? sectionCommand(flags) : JSON.stringify(contextCommand(flags)) + '\n');
      return 0;
    } catch (error) {
      process.stderr.write(`${error.message}\n`);
      return 1;
    }
  }
  if (command === 'context-check') {
    const result = contextCheckCommand(flags);
    process.stdout.write(JSON.stringify(result) + '\n');
    return result.over !== undefined && result.over.length > 0 ? 1 : 0;
  }
  if (command === 'agent-liveness') return agentLivenessCommand(flags);
  if (command === 'timing-summary') {
    process.stdout.write(JSON.stringify(timingSummaryCommand(flags)) + '\n');
    return 0;
  }
  if (command === 'suite-git-check') {
    const discovered = runGit(['rev-parse', '--show-toplevel']).replace(/\r?\n$/, '');
    const checkout = fs.realpathSync(process.cwd());
    if (path.relative(checkout, fs.realpathSync(discovered)) !== '') fail(`git resolved worktree ${discovered}, expected ${checkout}`);
    process.stdout.write(runGit(['rev-parse', '--verify', '--quiet', 'HEAD^{commit}']));
    return 0;
  }
  if (command === 'checks-wait') {
    if (!/^[1-9]\d*$/.test(flags.pr)) fail('--pr <positive integer> required');
    if (flags.repo !== undefined && !/^[\w.-]+(\/[\w.-]+){1,2}$/.test(flags.repo)) fail('--repo must be [<host>/]<owner>/<repo>');
    const checks = await waitForChecks({ read: () => readChecks(flags.pr, flags.repo), sleep: delay, now: Date.now });
    process.stdout.write(JSON.stringify({ checks }) + '\n');
    return checks === 'pass' || checks === 'none' ? 0 : 1;
  }
  fail('usage: emit-manifest, manifest-digest, validate-ledger, persist-review, external-preflight, external-record-failure, route-task, defect-stalemate, memory-check, commit-check, attribution-check, impl-test-close, test-delta, stubs-due, config-check, design-tokens, html-assets, draft-snapshot, review-waves, wave-files, retro-candidates, scratch-dir, rotate-decisions, review-state-check, record-verdicts, latch-refresh, checklist-hits, section, context, context-check, agent-liveness, timing, timing-recover, timing-summary, suite-git-check, or checks-wait');
}

if (require.main === module) {
  main(process.argv).then((code) => { process.exitCode = code; }, (error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 2; });
}

module.exports = { AUDIT_BATCH_THRESHOLD_FILES, CAP_STANDALONE_SKILLS_BYTES, CHECKS_GRACE_MS, CHECKS_LIMIT_MS, CHECKS_POLL_MS, COMBINED_REVIEWER, EXTERNAL_REVIEWER, INTERNAL_REVIEWERS, LARGE_WAVE_FILES, LEDGER_NA_SHAPE, LEDGER_ROW_EXAMPLE, LEDGER_VOCABULARY, MAX_REVIEW_WAVES, NA_PREDICATES, SLOW_MINUTES, SLOW_TOP_N, WAVE_THRESHOLD_BYTES, WAVE_THRESHOLD_FILES, WAVE_THRESHOLD_LINES, agentLiveness, backlogRows, buildInvocation, configEntries, contextBundle, contextRefs, coverageManifestDigest, defectStalemate, draftSnapshot, emitCoverageManifest, externalPreflight, checklistHits, isDocumentation, isTest, latchRefresh, loadWorkflow, markdownSection, numstatLines, persistReview, projectConfigStat, recordExternalFailure, retroCandidates, readChecks, retroRows, reviewFindings, reviewWaveCount, reviewerFiles, reviewerKeys, routeTask, standaloneSkillBytes, standaloneSkillFiles, timingAppend, timingRecover, timingSummary, triggerMatches, validateCoverageLedger, validateWaveDivision, waitForChecks, waveFiles, fingerprint };
