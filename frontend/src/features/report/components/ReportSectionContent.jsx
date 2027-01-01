import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '../../../components/ui/Badge.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { ReportArchitectureSection } from './ReportArchitectureSection.jsx';

const INPUT_CLASS =
  'w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-300';

function UnavailableNotice({ label, linkTo }) {
  return (
    <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 px-5 py-6 text-xs text-slate-600">
      <p className="font-medium text-slate-800">{label} is not available yet.</p>
      <p className="mt-1">
        Complete the corresponding analysis section first so actual data can appear here without
        inventing content.
      </p>
      {linkTo && (
        <Link
          to={linkTo}
          className="mt-3 inline-block font-medium text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
        >
          Go to {label} →
        </Link>
      )}
    </div>
  );
}

function EditableStringList({ label, items = [], onChange }) {
  const safe = Array.isArray(items) ? items : [];
  return (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      {safe.map((val, idx) => (
        <div key={`${label}-${idx}`} className="flex items-center gap-2">
          <input
            type="text"
            value={val}
            onChange={(e) => {
              const next = [...safe];
              next[idx] = e.target.value;
              onChange(next);
            }}
            className={INPUT_CLASS}
          />
          <Button
            size="sm"
            variant="ghost"
            type="button"
            onClick={() => onChange(safe.filter((_, i) => i !== idx))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button size="sm" variant="secondary" type="button" onClick={() => onChange([...safe, ''])}>
        + Add item
      </Button>
    </div>
  );
}

/**
 * Renders each of the 14 consolidated report sections in a clean document layout
 * with section-level inline editing (separate from original AI records).
 */
export function ReportSectionContent({ sectionId, data, architecture, onUpdate }) {
  const [editing, setEditing] = useState(false);

  if (!data) return null;

  if (sectionId === 'architecture') {
    return <ReportArchitectureSection sectionData={data} architecture={architecture} />;
  }

  const toggleEdit = () => setEditing((prev) => !prev);

  const editBar = (canEdit = true) =>
    canEdit ? (
      <div className="mb-4 flex justify-end">
        <Button size="sm" variant={editing ? 'primary' : 'secondary'} onClick={toggleEdit}>
          {editing ? 'Done Editing' : 'Edit Section'}
        </Button>
      </div>
    ) : null;

  // 1. Executive Summary
  if (sectionId === 'executiveSummary') {
    if (!data.available) return <UnavailableNotice label="Executive Summary" linkTo="/workspace" />;
    return (
      <div className="space-y-4">
        {editBar(true)}
        {editing ? (
          <div className="space-y-4 text-xs">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Project Overview</span>
              <textarea
                rows={4}
                value={data.overview || ''}
                onChange={(e) => onUpdate({ overview: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Problem Being Addressed</span>
              <textarea
                rows={3}
                value={data.problemStatement || ''}
                onChange={(e) => onUpdate({ problemStatement: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Proposed Solution</span>
              <textarea
                rows={3}
                value={data.proposedSolution || ''}
                onChange={(e) => onUpdate({ proposedSolution: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <EditableStringList
              label="Project Objectives"
              items={data.objectives}
              onChange={(objectives) => onUpdate({ objectives })}
            />
          </div>
        ) : (
          <div className="space-y-4 text-sm leading-6 text-slate-700">
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Project Overview
              </h3>
              <p className="mt-1">{data.overview || '—'}</p>
            </div>
            {data.problemStatement && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Problem &amp; Purpose
                </h3>
                <p className="mt-1">{data.problemStatement}</p>
              </div>
            )}
            {data.proposedSolution && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Proposed Solution
                </h3>
                <p className="mt-1">{data.proposedSolution}</p>
              </div>
            )}
            {data.objectives?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Objectives
                </h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                  {data.objectives.map((o, idx) => (
                    <li key={`obj-${idx}`}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {data.summaryNote && (
              <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">
                {data.summaryNote}
              </p>
            )}
          </div>
        )}
      </div>
    );
  }

  // 2. Classification
  if (sectionId === 'classification') {
    if (!data.available)
      return (
        <UnavailableNotice label="Project Classification" linkTo="/workspace/classification" />
      );
    return (
      <dl className="grid grid-cols-1 gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs text-slate-500">Primary Category</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{data.primaryCategory || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Secondary Category</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{data.secondaryCategory || 'None'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Project Type</dt>
          <dd className="mt-0.5 font-medium text-slate-900">{data.projectType || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Platform</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {data.platform?.join(', ') || 'Unspecified'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Complexity Classification</dt>
          <dd className="mt-0.5 font-medium text-slate-900">
            {data.complexityCategory || 'Pending Phase 10 analysis'}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Classification Confidence</dt>
          <dd className="mt-0.5 font-mono font-medium text-slate-900">
            {typeof data.confidence === 'number' ? `${Math.round(data.confidence * 100)}%` : '—'}
          </dd>
        </div>
        {data.evidence?.length > 0 && (
          <div className="sm:col-span-2">
            <dt className="text-xs text-slate-500">Supporting Evidence</dt>
            <dd className="mt-1">
              <ul className="list-disc space-y-1 pl-5 text-xs text-slate-700">
                {data.evidence.map((ev, idx) => (
                  <li key={`ev-${idx}`}>{ev}</li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>
    );
  }

  // 3. Requirements
  if (sectionId === 'requirements') {
    if (!data.available)
      return <UnavailableNotice label="Requirements Analysis" linkTo="/workspace/requirements" />;
    const items = data.items || [];
    return (
      <div className="space-y-4">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3 text-xs">
            {items.map((item, idx) => (
              <div
                key={`${item.id}-${idx}`}
                className="space-y-2 rounded border border-slate-200 p-3"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    value={item.id}
                    placeholder="ID"
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, id: e.target.value };
                      onUpdate({ items: next });
                    }}
                    className={INPUT_CLASS}
                  />
                  <input
                    value={item.title}
                    placeholder="Title"
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, title: e.target.value };
                      onUpdate({ items: next });
                    }}
                    className={INPUT_CLASS}
                  />
                  <select
                    value={item.priority}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx] = { ...item, priority: e.target.value };
                      onUpdate({ items: next });
                    }}
                    className={INPUT_CLASS}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                    <option value="Not specified">Not specified</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={item.description}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...item, description: e.target.value };
                    onUpdate({ items: next });
                  }}
                  className={INPUT_CLASS}
                />
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onUpdate({ items: items.filter((_, i) => i !== idx) })}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onUpdate({
                  items: [
                    ...items,
                    {
                      id: `FR-${String(items.length + 1).padStart(3, '0')}`,
                      group: 'Functional',
                      title: '',
                      description: '',
                      priority: 'Medium',
                      evidenceLevel: 'explicit',
                      sourceText: '',
                    },
                  ],
                })
              }
            >
              + Add Requirement
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 pr-3 font-medium">Requirement</th>
                  <th className="py-2 font-medium">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((r, idx) => (
                  <tr key={`${r.id}-${idx}`} className="align-top">
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{r.id}</td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{r.group}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">{r.title}</p>
                      <p className="mt-0.5 text-slate-600">{r.description}</p>
                      {r.sourceText && (
                        <p className="mt-1 text-[11px] text-slate-400 italic">“{r.sourceText}”</p>
                      )}
                    </td>
                    <td className="py-2.5 whitespace-nowrap">
                      <Badge tone={r.priority === 'High' ? 'warn' : 'neutral'}>{r.priority}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // 4. Ambiguities
  if (sectionId === 'ambiguities') {
    if (!data.available)
      return <UnavailableNotice label="Ambiguity Analysis" linkTo="/workspace/ambiguities" />;
    return (
      <div className="space-y-5 text-xs">
        {data.ambiguities?.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold text-slate-800">Ambiguous Statements</h3>
            <ul className="divide-y divide-slate-100">
              {data.ambiguities.map((a) => (
                <li key={a.id} className="space-y-1 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      <span className="mr-1.5 font-mono text-slate-500">{a.id}</span>“
                      {a.ambiguousPhrase}”
                    </span>
                    <Badge tone={a.impact === 'High' ? 'warn' : 'neutral'}>{a.impact}</Badge>
                  </div>
                  <p className="text-slate-600">{a.explanation}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {data.missingInformation?.length > 0 && (
          <div>
            <h3 className="mb-2 font-semibold text-slate-800">Missing Information</h3>
            <ul className="divide-y divide-slate-100">
              {data.missingInformation.map((m) => (
                <li key={m.id} className="space-y-1 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-slate-900">
                      <span className="mr-1.5 font-mono text-slate-500">{m.id}</span>
                      {m.decision}
                    </span>
                    <Badge tone={m.importance === 'Critical' ? 'error' : 'warn'}>
                      {m.importance}
                    </Badge>
                  </div>
                  <p className="text-slate-600">{m.explanation}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {data.ambiguities?.length === 0 && data.missingInformation?.length === 0 && (
          <p className="text-slate-500">No significant ambiguities or missing decisions flagged.</p>
        )}
        {data.traceability?.length > 0 && (
          <div className="overflow-x-auto border-t border-slate-100 pt-4">
            <h3 className="mb-2 font-semibold text-slate-800">Requirement Traceability</h3>
            <table className="w-full min-w-[520px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-1.5 pr-3 font-medium">ID</th>
                  <th className="py-1.5 pr-3 font-medium">Status</th>
                  <th className="py-1.5 font-medium">Quotation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.traceability.map((t, idx) => (
                  <tr key={`${t.requirementId}-${idx}`}>
                    <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">
                      {t.requirementId}
                    </td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <Badge tone={t.status === 'Fully supported' ? 'active' : 'warn'}>
                        {t.status}
                      </Badge>
                    </td>
                    <td className="py-2 text-slate-600 italic">{t.sourceQuote || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  // 5. Project Scope
  if (sectionId === 'scope') {
    if (!data.available)
      return <UnavailableNotice label="Project Scope" linkTo="/workspace/scope" />;
    const inScope = data.inScope || [];
    const outOfScope = data.outOfScope || [];
    return (
      <div className="space-y-5 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-4">
            <h3 className="font-semibold text-slate-800">In-Scope Features</h3>
            {inScope.map((s, idx) => (
              <div key={`${s.id}-${idx}`} className="space-y-2 rounded border border-slate-200 p-3">
                <input
                  value={s.featureName}
                  onChange={(e) => {
                    const next = [...inScope];
                    next[idx] = { ...s, featureName: e.target.value };
                    onUpdate({ inScope: next });
                  }}
                  className={INPUT_CLASS}
                />
                <textarea
                  rows={2}
                  value={s.description}
                  onChange={(e) => {
                    const next = [...inScope];
                    next[idx] = { ...s, description: e.target.value };
                    onUpdate({ inScope: next });
                  }}
                  className={INPUT_CLASS}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onUpdate({ inScope: inScope.filter((_, i) => i !== idx) })}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onUpdate({
                  inScope: [
                    ...inScope,
                    {
                      id: `SCP-${String(inScope.length + 1).padStart(3, '0')}`,
                      featureName: '',
                      description: '',
                      status: 'Proposed',
                    },
                  ],
                })
              }
            >
              + Add In-Scope Feature
            </Button>
          </div>
        ) : (
          <>
            <div>
              <h3 className="mb-2 font-semibold text-slate-800">In-Scope Features</h3>
              <ul className="divide-y divide-slate-100">
                {inScope.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        <span className="mr-1.5 font-mono text-slate-500">{s.id}</span>
                        {s.featureName}
                      </span>
                      <Badge tone={s.status === 'Confirmed' ? 'active' : 'warn'}>{s.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-slate-600">{s.description}</p>
                  </li>
                ))}
              </ul>
            </div>
            {outOfScope.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-800">Out-of-Scope / Exclusions</h3>
                <ul className="divide-y divide-slate-100">
                  {outOfScope.map((o) => (
                    <li key={o.id} className="py-2">
                      <span className="font-medium text-slate-900">{o.featureName}</span>{' '}
                      <Badge tone="neutral">{o.exclusionType}</Badge>
                      <p className="mt-0.5 text-slate-600">{o.description}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.boundaries?.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-800">Scope Boundaries</h3>
                <ul className="list-disc space-y-1 pl-4 text-slate-600">
                  {data.boundaries.map((b, idx) => (
                    <li key={`bnd-${idx}`}>
                      <strong className="text-slate-800">{b.area}:</strong> {b.description}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // 6. Deliverables & AC
  if (sectionId === 'deliverables') {
    if (!data.available)
      return <UnavailableNotice label="Deliverables" linkTo="/workspace/scope" />;
    const items = data.items || [];
    const criteria = data.acceptanceCriteria || [];
    return (
      <div className="space-y-5 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3">
            {items.map((d, idx) => (
              <div key={`${d.id}-${idx}`} className="space-y-2 rounded border border-slate-200 p-3">
                <input
                  value={d.title}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...d, title: e.target.value };
                    onUpdate({ items: next });
                  }}
                  className={INPUT_CLASS}
                />
                <textarea
                  rows={2}
                  value={d.description}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...d, description: e.target.value };
                    onUpdate({ items: next });
                  }}
                  className={INPUT_CLASS}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onUpdate({ items: items.filter((_, i) => i !== idx) })}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onUpdate({
                  items: [
                    ...items,
                    {
                      id: `DEL-${String(items.length + 1).padStart(3, '0')}`,
                      title: '',
                      category: 'Other',
                      description: '',
                      status: 'Proposed',
                      completionDescription: '',
                    },
                  ],
                })
              }
            >
              + Add Deliverable
            </Button>
          </div>
        ) : (
          <>
            <table className="w-full min-w-[540px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="py-2 pr-3 font-medium">Deliverable</th>
                  <th className="py-2 pr-3 font-medium">Category</th>
                  <th className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((d) => (
                  <tr key={d.id} className="align-top">
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-500">{d.id}</td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-slate-900">{d.title}</p>
                      <p className="mt-0.5 text-slate-600">{d.description}</p>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">{d.category}</td>
                    <td className="py-2.5 whitespace-nowrap">
                      <Badge tone={d.status === 'Confirmed' ? 'active' : 'warn'}>{d.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {criteria.length > 0 && (
              <div>
                <h3 className="mb-2 font-semibold text-slate-800">Acceptance Criteria</h3>
                <ul className="list-disc space-y-1 pl-4 text-slate-700">
                  {criteria.map((ac) => (
                    <li key={ac.id}>
                      <span className="font-mono text-[11px] text-slate-500">{ac.id}:</span>{' '}
                      {ac.criterion}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // 7. Clarification Questions
  if (sectionId === 'clarificationQuestions') {
    if (!data.available)
      return <UnavailableNotice label="Clarification Questions" linkTo="/workspace/questions" />;
    const items = data.items || [];
    return (
      <div className="space-y-4 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3">
            {items.map((q, idx) => (
              <div key={`${q.id}-${idx}`} className="space-y-2 rounded border border-slate-200 p-3">
                <input
                  value={q.question}
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...q, question: e.target.value };
                    onUpdate({ items: next });
                  }}
                  className={INPUT_CLASS}
                />
                <input
                  value={q.whyItMatters}
                  placeholder="Why it matters"
                  onChange={(e) => {
                    const next = [...items];
                    next[idx] = { ...q, whyItMatters: e.target.value };
                    onUpdate({ items: next });
                  }}
                  className={INPUT_CLASS}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onUpdate({ items: items.filter((_, i) => i !== idx) })}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                onUpdate({
                  items: [
                    ...items,
                    {
                      id: `Q-${String(items.length + 1).padStart(3, '0')}`,
                      question: '',
                      whyItMatters: '',
                      priority: 'Important',
                    },
                  ],
                })
              }
            >
              + Add Question
            </Button>
          </div>
        ) : items.length === 0 ? (
          <p className="text-slate-500">No clarification questions generated.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {items.map((q) => (
              <li key={q.id} className="space-y-1 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-slate-900">
                    <span className="mr-1.5 font-mono text-slate-500">{q.id}</span>
                    {q.question}
                  </span>
                  <Badge tone={q.priority === 'Critical' ? 'error' : 'warn'}>{q.priority}</Badge>
                </div>
                <p className="text-slate-600">{q.whyItMatters}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  // 8. Dependencies
  if (sectionId === 'dependencies') {
    if (!data.available)
      return <UnavailableNotice label="Dependencies" linkTo="/workspace/roadmap" />;
    const combined = [
      ...(data.unresolvedDecisions || []),
      ...(data.externalDependencies || []),
      ...(data.scopeDependencies || []).map((d) => ({
        id: d.id,
        category: d.type,
        description: `${d.dependentItem} depends on ${d.prerequisiteItem}`,
        status: d.status,
        requiredAction: d.explanation,
      })),
    ];
    return combined.length === 0 ? (
      <p className="text-xs text-slate-500">
        No pending decisions or external dependencies listed.
      </p>
    ) : (
      <ul className="divide-y divide-slate-100 text-xs">
        {combined.map((item) => (
          <li key={item.id} className="space-y-1 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-slate-500">{item.id}</span>
                {item.category && <Badge tone="neutral">{item.category}</Badge>}
              </div>
              <Badge tone="warn">{item.status}</Badge>
            </div>
            <p className="font-medium text-slate-900">{item.description}</p>
            {item.requiredAction && <p className="text-slate-600">{item.requiredAction}</p>}
          </li>
        ))}
      </ul>
    );
  }

  // 9. Technology Stack
  if (sectionId === 'technology') {
    if (!data.available)
      return (
        <UnavailableNotice label="Technology Recommendations" linkTo="/workspace/technology" />
      );
    return (
      <div className="space-y-4 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Recommended Stack</span>
              <input
                value={data.recommendedStackName || ''}
                onChange={(e) => onUpdate({ recommendedStackName: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Recommendation Rationale</span>
              <textarea
                rows={4}
                value={data.recommendationReason || ''}
                onChange={(e) => onUpdate({ recommendationReason: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
          </div>
        ) : (
          <>
            <div className="rounded-md border border-slate-200 bg-slate-50/70 p-4">
              <p className="text-[11px] font-medium tracking-wide text-slate-500 uppercase">
                Recommended Stack
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {data.recommendedStackName || '—'}
              </p>
              <p className="mt-1.5 leading-5 text-slate-700">{data.recommendationReason}</p>
            </div>
            {data.recommendedComponents && (
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Object.entries(data.recommendedComponents)
                  .filter(([, arr]) => Array.isArray(arr) && arr.length > 0)
                  .map(([key, arr]) => (
                    <div key={key}>
                      <dt className="text-[11px] text-slate-500 capitalize">{key}</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">{arr.join(', ')}</dd>
                    </div>
                  ))}
              </dl>
            )}
            {data.standardComparison?.length > 0 && (
              <div className="overflow-x-auto border-t border-slate-100 pt-3">
                <h3 className="mb-2 font-semibold text-slate-800">Standard Stack Comparison</h3>
                <table className="w-full min-w-[480px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-3 font-medium">Criterion</th>
                      {(data.stackOptions || []).map((st) => (
                        <th key={st.stackId} className="py-1.5 pr-3 font-medium">
                          {st.stackName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.standardComparison.map((row, idx) => (
                      <tr key={`std-${idx}`}>
                        <td className="py-2 pr-3 font-medium text-slate-700">{row.criterion}</td>
                        {(data.stackOptions || []).map((st) => {
                          const cell = row.values?.find((v) => v.stackId === st.stackId);
                          return (
                            <td key={st.stackId} className="py-2 pr-3 text-slate-600">
                              {cell?.value || '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // 10. Timeline
  if (sectionId === 'timeline') {
    if (!data.available)
      return <UnavailableNotice label="Timeline & Effort" linkTo="/workspace/timeline" />;
    return (
      <div className="space-y-4 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Estimation Basis / Assumptions</span>
              <textarea
                rows={3}
                value={data.estimationBasis || ''}
                onChange={(e) => onUpdate({ estimationBasis: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
          </div>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Best case</dt>
                <dd className="mt-0.5 text-base font-semibold text-slate-900">
                  {data.bestCase ? `${data.bestCase.duration} ${data.bestCase.unit}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Expected</dt>
                <dd className="mt-0.5 text-base font-semibold text-slate-900">
                  {data.expected ? `${data.expected.duration} ${data.expected.unit}` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Conservative</dt>
                <dd className="mt-0.5 text-base font-semibold text-slate-900">
                  {data.conservative
                    ? `${data.conservative.duration} ${data.conservative.unit}`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Total Effort</dt>
                <dd className="mt-0.5 text-base font-semibold text-slate-900">
                  {data.totalPersonHours ?? 0} hrs ({data.totalPersonDays ?? 0} days)
                </dd>
              </div>
            </dl>
            {data.reconciliationExplanation && (
              <p className="text-slate-600">{data.reconciliationExplanation}</p>
            )}
            {data.tasks?.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[500px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-medium">ID</th>
                      <th className="py-2 pr-3 font-medium">Task</th>
                      <th className="py-2 pr-3 font-medium">Scope</th>
                      <th className="py-2 text-right font-medium">Hours</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.tasks.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2 pr-3 font-mono text-[11px] text-slate-500">{t.id}</td>
                        <td className="py-2 pr-3 font-medium text-slate-900">{t.name}</td>
                        <td className="py-2 pr-3 text-slate-600">{t.scopeClassification}</td>
                        <td className="py-2 text-right font-mono text-slate-800">
                          {t.estimatedHours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // 11. Roadmap
  if (sectionId === 'roadmap') {
    if (!data.available)
      return <UnavailableNotice label="Development Roadmap" linkTo="/workspace/roadmap" />;
    const milestones = data.milestones || [];
    return (
      <div className="space-y-4 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-3">
            {milestones.map((m, idx) => (
              <div
                key={`${m.milestoneId}-${idx}`}
                className="space-y-2 rounded border border-slate-200 p-3"
              >
                <input
                  value={m.name}
                  onChange={(e) => {
                    const next = [...milestones];
                    next[idx] = { ...m, name: e.target.value };
                    onUpdate({ milestones: next });
                  }}
                  className={INPUT_CLASS}
                />
                <input
                  value={m.objective}
                  onChange={(e) => {
                    const next = [...milestones];
                    next[idx] = { ...m, objective: e.target.value };
                    onUpdate({ milestones: next });
                  }}
                  className={INPUT_CLASS}
                />
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full min-w-[540px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Milestone</th>
                <th className="py-2 pr-3 font-medium">Schedule</th>
                <th className="py-2 pr-3 font-medium">Duration</th>
                <th className="py-2 font-medium">Objective</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {milestones.map((m) => (
                <tr key={m.milestoneId} className="align-top">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">
                    <span className="mr-1 font-mono text-[11px] text-slate-500">
                      {m.milestoneId}
                    </span>
                    {m.name}
                  </td>
                  <td className="py-2.5 pr-3 font-mono whitespace-nowrap text-slate-600">
                    {m.startPeriod} – {m.endPeriod}
                  </td>
                  <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                    {m.durationLabel}
                  </td>
                  <td className="py-2.5 text-slate-600">{m.objective}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    );
  }

  // 12. Complexity & Feasibility
  if (sectionId === 'feasibility') {
    if (!data.available)
      return (
        <UnavailableNotice label="Complexity & Feasibility" linkTo="/workspace/project-analysis" />
      );
    return (
      <div className="space-y-4 text-xs">
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-slate-500">Overall Complexity</dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {data.complexityScore}/100
            </dd>
            <p className="text-[11px] text-slate-500">{data.complexityCategory}</p>
          </div>
          <div>
            <dt className="text-slate-500">Overall Feasibility</dt>
            <dd className="mt-0.5 text-lg font-semibold text-slate-900">
              {data.feasibilityScore}/100
            </dd>
            <p className="text-[11px] text-slate-500">{data.feasibilityCategory}</p>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-500">Assessment</dt>
            <dd className="mt-1">
              <Badge tone={data.classification === 'Feasible' ? 'active' : 'warn'}>
                {data.classification}
              </Badge>
            </dd>
            <p className="mt-1 text-slate-600">{data.classificationReason}</p>
          </div>
        </dl>

        <ul className="divide-y divide-slate-100">
          {(data.dimensions || []).map((dim) => (
            <li key={dim.key} className="space-y-1 py-2.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-900">{dim.label}</span>
                <span className="font-mono text-slate-700">
                  {dim.score}/100 · {dim.category}
                </span>
              </div>
              <p className="text-slate-600">{dim.explanation}</p>
            </li>
          ))}
          {data.economic && (
            <li className="space-y-1 py-2.5">
              <div className="flex items-center justify-between">
                <span className="font-medium text-slate-900">Economic feasibility</span>
                <Badge tone="planned">
                  {data.economic.status === 'assessed' && typeof data.economic.score === 'number'
                    ? `${data.economic.score}/100`
                    : 'Requires further information'}
                </Badge>
              </div>
              <p className="text-slate-600">{data.economic.explanation}</p>
            </li>
          )}
        </ul>
      </div>
    );
  }

  // 14. Final Project Summary
  if (sectionId === 'finalSummary') {
    if (!data.available) return <UnavailableNotice label="Final Summary" linkTo="/workspace" />;
    return (
      <div className="space-y-4 text-xs">
        {editBar(true)}
        {editing ? (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="font-medium text-slate-700">Overall Project Assessment</span>
              <textarea
                rows={4}
                value={data.overallAssessment || ''}
                onChange={(e) => onUpdate({ overallAssessment: e.target.value })}
                className={INPUT_CLASS}
              />
            </label>
            <EditableStringList
              label="Recommended Next Steps"
              items={data.recommendedNextSteps}
              onChange={(recommendedNextSteps) => onUpdate({ recommendedNextSteps })}
            />
          </div>
        ) : (
          <div className="space-y-4 text-sm leading-6 text-slate-700">
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                Overall Assessment
              </h3>
              <p className="mt-1">{data.overallAssessment}</p>
            </div>
            {data.unresolvedDecisions?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Unresolved Decisions
                </h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                  {data.unresolvedDecisions.map((d, idx) => (
                    <li key={`ud-${idx}`}>{d}</li>
                  ))}
                </ul>
              </div>
            )}
            {data.recommendedNextSteps?.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Recommended Next Steps
                </h3>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                  {data.recommendedNextSteps.map((step, idx) => (
                    <li key={`ns-${idx}`}>{step}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return null;
}
