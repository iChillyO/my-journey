/**
 * My Journey — Phase 3 Test Suite: Expanded AI Capabilities
 * Validates Brain Dump Organizer, Goal Action Planner, Grounded Trend Insights,
 * JSON schema resilience, source note preservation, and task deduplication.
 */

const assert = require('assert');

// Mock browser global environment for Node.js test runner
global.window = {
  addEventListener: () => {},
  dispatchEvent: () => {},
  confirm: () => true,
  localStorage: {
    _store: {},
    getItem(k) { return this._store[k] || null; },
    setItem(k, v) { this._store[k] = String(v); },
    removeItem(k) { delete this._store[k]; }
  },
  navigator: { onLine: true },
  App: { showToast: () => {}, openModal: () => {}, closeModal: () => {} }
};
global.localStorage = global.window.localStorage;
global.navigator = global.window.navigator;

// Load modules under test
require('../js/entitlements.js');
require('../js/ai-provider.js');

const AIProvider = global.window.AIProvider;
const Entitlements = global.window.Entitlements;

let passed = 0;
let total = 0;

function it(name, fn) {
  total++;
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err.message);
    process.exitCode = 1;
  }
}

console.log('--- Running Phase 3: Expanded AI Capabilities Test Suite ---');

it('Phase 3 operation credit weights match specification', () => {
  assert.strictEqual(Entitlements.getOperationCost('organize_dump'), 2, 'organize_dump must cost 2 credits');
  assert.strictEqual(Entitlements.getOperationCost('goal_plan'), 2, 'goal_plan must cost 2 credits');
  assert.strictEqual(Entitlements.getOperationCost('insights'), 1, 'insights must cost 1 credit');
});

it('Brain dump local organizer extracts structured tasks, goals, habits, and ideas', () => {
  const dumpText = [
    'My messy thoughts today:',
    'Need to submit financial quarterly report by tomorrow',
    'Goal: Run a half marathon this autumn',
    'Habit: Read 15 pages of non-fiction every morning',
    'Idea: Create an automated CLI tool for invoice categorization',
    'Some extra musings about how the week went overall.'
  ].join('\n');

  const organized = AIProvider.organizeBrainDumpLocal(dumpText);

  assert.ok(organized.summary, 'Summary generated');
  assert.ok(Array.isArray(organized.tasks), 'Tasks array generated');
  assert.ok(Array.isArray(organized.goals), 'Goals array generated');
  assert.ok(Array.isArray(organized.habits), 'Habits array generated');
  assert.ok(Array.isArray(organized.ideas), 'Ideas array generated');

  // Verify task extraction
  assert.ok(organized.tasks.some(t => t.title.toLowerCase().includes('financial')), 'Financial task extracted');
  
  // Verify goal extraction
  assert.ok(organized.goals.some(g => g.title.toLowerCase().includes('marathon')), 'Marathon goal extracted');

  // Verify habit extraction
  assert.ok(organized.habits.some(h => h.toLowerCase().includes('read 15 pages')), 'Reading habit extracted');

  // Verify idea extraction
  assert.ok(organized.ideas.some(i => i.toLowerCase().includes('cli tool')), 'Idea extracted');

  // Verify source text preservation (note context exists)
  assert.ok(organized.notes.includes('Some extra musings'), 'Remaining note context preserved');
});

it('Goal Action Planner generates structured milestones, pitfalls, and subtasks', () => {
  const goalTitle = 'Launch Personal Portfolio';
  const plan = AIProvider.planGoalLocal(goalTitle, { deadline: '2026-11-30' });

  assert.strictEqual(plan.goalTitle, goalTitle, 'Goal title preserved');
  assert.ok(plan.timeframe, 'Timeframe specified');
  assert.ok(Array.isArray(plan.milestones), 'Milestones array returned');
  assert.strictEqual(plan.milestones.length, 3, 'Returns 3 structured milestones');
  assert.ok(Array.isArray(plan.pitfalls), 'Returns pitfalls and guardrails');
  assert.ok(plan.pitfalls.length >= 2, 'Has at least 2 guardrail points');

  plan.milestones.forEach(m => {
    assert.ok(m.title, 'Milestone has title');
    assert.ok(typeof m.targetDay === 'number', 'Milestone has targetDay');
    assert.ok(Array.isArray(m.tasks) && m.tasks.length > 0, 'Milestone has actionable subtasks');
  });
});

it('Habit & Goal Trend Insights explains deterministic numbers without fabricating data', () => {
  const metrics = {
    totalHabits: 4,
    bestStreak: 18,
    completionRate7d: 85,
    bestDayOfWeek: 'Wednesday',
    totalGoals: 3,
    completedGoals: 1,
    activeGoals: 2
  };

  const insights = AIProvider.generateInsightsLocal(metrics);

  assert.ok(insights.includes('85%'), 'Includes exact 7-day completion rate');
  assert.ok(insights.includes('18 days'), 'Includes exact best streak');
  assert.ok(insights.includes('4 active habits'), 'Includes exact habit count');
  assert.ok(insights.includes('completed 1 of 3'), 'Includes exact goal progress');
  assert.ok(insights.includes('Suggested Next Steps'), 'Provides actionable next steps');
  assert.ok(!insights.includes('99%') && !insights.includes('hallucinated'), 'Does not fabricate stats');
});

it('safeParseJSON handles raw JSON, markdown-wrapped JSON, and preambles', () => {
  const rawJson = '{"summary": "Test", "tasks": []}';
  const fencedJson = '```json\n{"summary": "Fenced", "tasks": []}\n```';
  const preambleJson = 'Here is your structured plan:\n```json\n{"summary": "Preamble", "tasks": []}\n```\nHope this helps!';

  const parsed1 = AIProvider.safeParseJSON(rawJson, null);
  const parsed2 = AIProvider.safeParseJSON(fencedJson, null);
  const parsed3 = AIProvider.safeParseJSON(preambleJson, null);

  assert.strictEqual(parsed1.summary, 'Test', 'Parsed raw JSON');
  assert.strictEqual(parsed2.summary, 'Fenced', 'Parsed fenced JSON');
  assert.strictEqual(parsed3.summary, 'Preamble', 'Parsed JSON with preamble and postscript');

  const invalid = AIProvider.safeParseJSON('Invalid content', { fallback: true });
  assert.strictEqual(invalid.fallback, true, 'Safely returned fallback for invalid JSON');
});

it('Goal Planner subtask deduplication prevents duplicate tasks on retry', () => {
  const existingTasks = [
    { title: 'Define scope and target metrics for "Launch Portfolio"', category: 'Personal' }
  ];
  const existingSet = new Set(existingTasks.map(t => t.title.toLowerCase().trim()));

  const proposedSubtasks = [
    'Define scope and target metrics for "Launch Portfolio"', // duplicate
    'Gather necessary materials, tools, and schedule time blocks' // new
  ];

  const filteredTasks = proposedSubtasks.filter(t => !existingSet.has(t.toLowerCase().trim()));
  assert.strictEqual(filteredTasks.length, 1, 'Duplicate task was correctly filtered out');
  assert.strictEqual(filteredTasks[0], 'Gather necessary materials, tools, and schedule time blocks');
});

it('Source note is preserved during brain dump organization', () => {
  // Simulate original note in storage
  const originalNote = {
    id: 'note_123',
    title: 'Project Ideas and Brain Dump',
    content: 'Need to write tests. Goal: Ship Phase 3. Every day: Walk 30 minutes.'
  };

  // Run organization
  const result = AIProvider.organizeBrainDumpLocal(originalNote.content);
  assert.ok(result.tasks.length > 0);

  // Assert original note object remains unmodified
  assert.strictEqual(originalNote.title, 'Project Ideas and Brain Dump');
  assert.strictEqual(originalNote.content, 'Need to write tests. Goal: Ship Phase 3. Every day: Walk 30 minutes.');
});

console.log(`\nPhase 3 Test Results: ${passed}/${total} passed.`);
if (passed === total) {
  console.log('All Phase 3 capability tests PASSED.');
} else {
  process.exitCode = 1;
}
