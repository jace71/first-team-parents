"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  LINE_ITEM_KEYS,
  calculateChild,
  childrenFromHash,
  emptyChild,
  formatUSD,
  hashForChildren,
  payloadFromHash,
  sanitizeNumericInput,
  summarize,
} from "@/lib/cost-calculator";

// Figures live in the URL hash, not the query string. A hash is not sent with
// the page request and is not part of the analytics page URL, so a bookmark
// or a reload does not hand the numbers to the server or to the page-view tag.
// Nothing here calls analytics. replaceState does not emit hashchange, so a
// custom event refreshes the worksheet after a write.

const BUDGET_EVENT = "ftp-budget-hash";

function subscribeToBudget(callback) {
  window.addEventListener(BUDGET_EVENT, callback);
  window.addEventListener("hashchange", callback);
  return () => {
    window.removeEventListener(BUDGET_EVENT, callback);
    window.removeEventListener("hashchange", callback);
  };
}

function budgetHashSnapshot() {
  return window.location.hash;
}

function budgetHashServerSnapshot() {
  return "";
}

const LINE_LABELS = {
  teamFee: "Team fee",
  hotel: "Hotels",
  stayToPlay: "Stay-to-play",
  travel: "Travel",
  airfare: "Airfare",
  meals: "Meals",
  gate: "Gate fees",
  uniforms: "Uniforms",
  equipment: "Equipment",
  lessons: "Lessons",
  camps: "Camps and showcases",
  offseason: "Off-season training",
  credit: "Fundraising or sponsor credit",
};

function publishChildren(next) {
  const desired = hashForChildren(next);
  const desiredPayload = desired.startsWith("#") ? desired.slice("#budget=".length) : "";
  const currentPayload = payloadFromHash(window.location.hash) ?? "";
  if (currentPayload !== desiredPayload) {
    const url = new URL(window.location.href);
    url.hash = desired ? desired.slice(1) : "";
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }
  window.dispatchEvent(new Event(BUDGET_EVENT));
}

function Field({ id, label, help, value, onChange, money = false }) {
  const helpId = `${id}-help`;
  return (
    <div className="cost-field">
      <label className="cost-label" htmlFor={id}>
        {label}
        {money ? <span className="visually-hidden"> in dollars</span> : null}
      </label>
      <div className="cost-control">
        {money ? (
          <span className="cost-prefix" aria-hidden="true">
            $
          </span>
        ) : null}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          placeholder="your number"
          value={value}
          aria-describedby={helpId}
          onChange={(event) => {
            const next = sanitizeNumericInput(event.target.value);
            if (next === value) {
              event.currentTarget.value = value;
              return;
            }
            onChange(next);
          }}
        />
      </div>
      <p className="cost-help" id={helpId}>
        {help}
      </p>
    </div>
  );
}

function Computed({ label, formula, amount }) {
  return (
    <div className="cost-computed">
      <div className="cost-computed-copy">
        <p className="cost-computed-label">{label}</p>
        <p className="cost-help">{formula}</p>
      </div>
      <p className="cost-computed-value">{formatUSD(amount)}</p>
    </div>
  );
}

function Section({ number, title, level, children }) {
  const Tag = level === 4 ? "h4" : "h3";
  return (
    <section className="cost-section">
      <Tag className="cost-legend">
        <span className="cost-num">{number}</span>
        <span>{title}</span>
      </Tag>
      {children}
    </section>
  );
}

function ChildFields({ baseId, index, child, level, onField }) {
  const id = (key) => `${baseId}-${index}-${key}`;
  const set = (key) => (value) => onField(index, key, value);
  const mode = child.travelMode === "flat" ? "flat" : "miles";
  const lines = calculateChild(child).rounded;
  const radioName = `${baseId}-travel-${index}`;

  return (
    <div className="cost-child-fields">
      <Section number="01" title="Team" level={level}>
        <Field
          id={id("fee")}
          label="Team fee / dues"
          help="The amount the team bills for the season."
          value={child.teamFee}
          onChange={set("teamFee")}
          money
        />
      </Section>

      <Section number="02" title="Tournaments" level={level}>
        <div className="cost-grid-2">
          <Field
            id={id("events")}
            label="Number of tournaments"
            help="Events you expect this season."
            value={child.tournaments}
            onChange={set("tournaments")}
          />
          <Field
            id={id("hotels")}
            label="Tournaments needing a hotel"
            help="How many of those need an overnight stay."
            value={child.hotelTournaments}
            onChange={set("hotelTournaments")}
          />
          <Field
            id={id("nights")}
            label="Nights per hotel tournament"
            help="Nights you book for each of those events."
            value={child.nights}
            onChange={set("nights")}
          />
          <Field
            id={id("rate")}
            label="Hotel rate per night"
            help="What you expect to pay per night."
            value={child.hotelRate}
            onChange={set("hotelRate")}
            money
          />
          <div className="cost-span">
            <Computed
              label="Hotel total"
              formula="Hotel tournaments × nights × rate per night."
              amount={lines.hotel}
            />
          </div>
          <div className="cost-span">
            <Field
              id={id("stay")}
              label="Stay-to-play extra per hotel tournament"
              help="Optional. A charge tied to the event hotel, once per hotel tournament."
              value={child.stayToPlay}
              onChange={set("stayToPlay")}
              money
            />
          </div>
        </div>
      </Section>

      <Section number="03" title="Travel" level={level}>
        <fieldset className="cost-modes">
          <legend className="cost-mode-legend">How to count travel</legend>
          <div className="cost-mode-grid">
            <div className={mode === "miles" ? "cost-mode is-selected" : "cost-mode"}>
              <label className="cost-mode-label">
                <input
                  type="radio"
                  name={radioName}
                  value="miles"
                  checked={mode === "miles"}
                  aria-describedby={id("miles-status")}
                  onChange={() => onField(index, "travelMode", "miles")}
                />
                <span>Round-trip miles</span>
              </label>
              <p className="cost-mode-status" id={id("miles-status")}>
                {mode === "miles" ? "Included in the total" : "Not included in the total"}
              </p>
              <div className="cost-grid-2">
                <Field
                  id={id("miles")}
                  label="Round-trip miles per tournament"
                  help="Driving distance there and back, for one tournament."
                  value={child.miles}
                  onChange={set("miles")}
                />
                <Field
                  id={id("mile")}
                  label="Cost per mile"
                  help="What you count per mile."
                  value={child.perMile}
                  onChange={set("perMile")}
                  money
                />
              </div>
            </div>

            <div className={mode === "flat" ? "cost-mode is-selected" : "cost-mode"}>
              <label className="cost-mode-label">
                <input
                  type="radio"
                  name={radioName}
                  value="flat"
                  checked={mode === "flat"}
                  aria-describedby={id("flat-status")}
                  onChange={() => onField(index, "travelMode", "flat")}
                />
                <span>Flat cost per tournament</span>
              </label>
              <p className="cost-mode-status" id={id("flat-status")}>
                {mode === "flat" ? "Included in the total" : "Not included in the total"}
              </p>
              <Field
                id={id("flat")}
                label="Travel cost per tournament"
                help="What you spend to get to one tournament and back."
                value={child.flatTravel}
                onChange={set("flatTravel")}
                money
              />
            </div>
          </div>
        </fieldset>
        <Computed
          label="Travel total"
          formula={
            mode === "flat"
              ? "Flat cost × tournaments. Airfare is separate."
              : "Miles × cost per mile × tournaments. Airfare is separate."
          }
          amount={lines.travel}
        />
        <div className="cost-stack">
          <Field
            id={id("air")}
            label="Airfare total"
            help="Optional. Flights for the season. Enter the total, not a per-tournament amount."
            value={child.airfare}
            onChange={set("airfare")}
            money
          />
        </div>
      </Section>

      <Section number="04" title="Food and gate" level={level}>
        <div className="cost-grid-2">
          <Field
            id={id("days")}
            label="Days per tournament"
            help="Days you pay for meals and entry. Used for both lines below."
            value={child.days}
            onChange={set("days")}
          />
          <Field
            id={id("people")}
            label="People traveling"
            help="Players and adults you pay for."
            value={child.people}
            onChange={set("people")}
          />
          <Field
            id={id("meal")}
            label="Meals per person per day"
            help="Food cost for one person on one day."
            value={child.meal}
            onChange={set("meal")}
            money
          />
          <Field
            id={id("gate")}
            label="Gate fee per person per day"
            help="Entry cost for one person on one day."
            value={child.gate}
            onChange={set("gate")}
            money
          />
          <div className="cost-span">
            <Computed
              label="Meals total"
              formula="Per person per day × days × people × tournaments."
              amount={lines.meals}
            />
          </div>
          <div className="cost-span">
            <Computed
              label="Gate total"
              formula="Per person per day × days × people × tournaments."
              amount={lines.gate}
            />
          </div>
        </div>
      </Section>

      <Section number="05" title="Gear and training" level={level}>
        <div className="cost-stack">
          <Field
            id={id("uniforms")}
            label="Uniforms beyond the fee"
            help="Uniforms you buy that the team fee does not cover."
            value={child.uniforms}
            onChange={set("uniforms")}
            money
          />
          <Field
            id={id("gear")}
            label="Equipment replacement"
            help="Gear you expect to replace this season."
            value={child.equipment}
            onChange={set("equipment")}
            money
          />
        </div>
        <div className="cost-grid-3">
          <Field
            id={id("lsess")}
            label="Lessons per month"
            help="Sessions you expect in a month."
            value={child.lessonSessions}
            onChange={set("lessonSessions")}
          />
          <Field
            id={id("lrate")}
            label="Cost per lesson"
            help="What you pay for one session."
            value={child.lessonRate}
            onChange={set("lessonRate")}
            money
          />
          <Field
            id={id("lmonths")}
            label="Months of lessons"
            help="How many months you will pay for those sessions."
            value={child.lessonMonths}
            onChange={set("lessonMonths")}
          />
        </div>
        <Computed
          label="Lessons total"
          formula="Lessons per month × cost per lesson × months."
          amount={lines.lessons}
        />
        <div className="cost-stack">
          <Field
            id={id("camps")}
            label="Camps and showcases"
            help="The season's total for camps and showcases."
            value={child.camps}
            onChange={set("camps")}
            money
          />
          <Field
            id={id("off")}
            label="Off-season training"
            help="Training you pay for outside the season."
            value={child.offseason}
            onChange={set("offseason")}
            money
          />
        </div>
      </Section>

      <Section number="06" title="Credits" level={level}>
        <Field
          id={id("credit")}
          label="Fundraising or sponsor credit"
          help="Optional. Subtracted from this child's total."
          value={child.credit}
          onChange={set("credit")}
          money
        />
      </Section>
    </div>
  );
}

export default function CostCalculator() {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const summaryId = `${baseId}-summary`;
  const clearRef = useRef(null);
  const hash = useSyncExternalStore(
    subscribeToBudget,
    budgetHashSnapshot,
    budgetHashServerSnapshot,
  );
  const children = useMemo(() => childrenFromHash(hash) ?? [emptyChild()], [hash]);
  const [armed, setArmed] = useState(false);
  const summary = summarize(children);
  const canReset = hashForChildren(children) !== "";
  const hasSecond = children.length > 1;
  const level = hasSecond ? 4 : 3;

  useEffect(() => {
    if (!armed) return;
    clearRef.current?.focus();
    function onKey(event) {
      if (event.key === "Escape") setArmed(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [armed]);

  function commit(next) {
    setArmed(false);
    publishChildren(next);
  }

  function onField(index, key, value) {
    commit(
      children.map((child, childIndex) =>
        childIndex === index ? { ...child, [key]: value } : child,
      ),
    );
  }

  return (
    <div className="cost-calc" data-testid="cost-calculator">
      <header className="cost-header">
        <p className="kicker kicker-sage">Worksheet</p>
        <h2 className="cost-title" id={titleId}>
          Your season budget
        </h2>
        <p className="cost-dek">
          Enter what this season looks like for your family. Empty fields count as zero.
        </p>
      </header>

      <div className="cost-calc-grid">
        <form
          className="cost-card cost-form"
          autoComplete="off"
          onSubmit={(event) => event.preventDefault()}
          aria-labelledby={titleId}
        >
          {hasSecond ? <h3 className="cost-child-title">Child 1</h3> : null}
          <ChildFields
            baseId={baseId}
            index={0}
            child={children[0]}
            level={level}
            onField={onField}
          />

          <section className="cost-section" aria-labelledby={`${baseId}-kids`}>
            <h3 className="cost-legend" id={`${baseId}-kids`}>
              <span className="cost-num">07</span>
              <span>Kids</span>
            </h3>
            <p className="cost-help cost-kids-copy">
              A second child gets a separate set of lines. Two rosters rarely cost the
              same, and a shared hotel should not be doubled for you. The season total
              adds both children.
            </p>
            {hasSecond ? (
              <button
                type="button"
                className="btn btn-secondary cost-no-print"
                onClick={() => commit([children[0] ?? emptyChild()])}
              >
                Remove second child
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-secondary cost-no-print"
                onClick={() => commit([...children, emptyChild()])}
              >
                Add a second child
              </button>
            )}
          </section>

          {hasSecond ? (
            <div className="cost-child">
              <h3 className="cost-child-title">Child 2</h3>
              <p className="cost-help cost-kids-copy">
                This child&apos;s own fees, travel, and gear. Nothing is copied from child 1.
              </p>
              <ChildFields
                baseId={baseId}
                index={1}
                child={children[1]}
                level={4}
                onField={onField}
              />
            </div>
          ) : null}
        </form>

        <aside className="cost-card cost-summary" aria-labelledby={summaryId}>
          <div className="cost-total-block" aria-live="polite" aria-atomic="true">
            <h3 className="kicker" id={summaryId}>
              Season total
            </h3>
            <p className="cost-total" data-testid="season-total">
              {formatUSD(summary.total)}
            </p>
            <p className="cost-month">
              <span className="cost-money" data-testid="per-month">
                {formatUSD(summary.perMonth)}
              </span>
              <span> per month</span>
            </p>
            <p className="cost-help">
              Rounded to the nearest dollar. Per month is the season total divided by 12.
            </p>
          </div>

          <div className="cost-breakdown">
            <p className="kicker">By category</p>
            {hasSecond ? (
              <p className="cost-help">Category lines add both children.</p>
            ) : null}
            <ul className="cost-lines">
              {LINE_ITEM_KEYS.map((key) => {
                const amount = summary.rounded[key];
                const shown =
                  key === "credit" && amount !== 0 ? formatUSD(-amount) : formatUSD(amount);
                return (
                  <li className="cost-line" key={key}>
                    <span>{LINE_LABELS[key]}</span>
                    <span className="cost-money" data-testid={`line-${key}`}>
                      {shown}
                    </span>
                  </li>
                );
              })}
              {hasSecond
                ? summary.children.map((child, index) => (
                    <li
                      className={index === 0 ? "cost-line is-subtotal" : "cost-line"}
                      key={`child-${index}`}
                    >
                      <span>Child {index + 1}</span>
                      <span className="cost-money" data-testid={`child-total-${index}`}>
                        {formatUSD(child.total)}
                      </span>
                    </li>
                  ))
                : null}
            </ul>
          </div>

          <div className="cost-actions cost-no-print">
            <button type="button" className="btn btn-primary" onClick={() => window.print()}>
              Print / save as PDF
            </button>
            {armed ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary"
                  ref={clearRef}
                  onClick={() => commit([emptyChild()])}
                >
                  Clear all figures
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setArmed(false)}>
                  Keep editing
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setArmed(true)}
                disabled={!canReset}
              >
                Reset
              </button>
            )}
          </div>
          <p className="cost-bookmark">
            The address bar updates with your figures so a bookmark can bring you back.
          </p>
          <p className="cost-privacy">
            Your numbers stay in your browser. Nothing is saved or sent.
          </p>
        </aside>
      </div>
    </div>
  );
}
