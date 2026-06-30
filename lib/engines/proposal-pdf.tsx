import { Document, Page, Text, View, StyleSheet, pdf } from "@react-pdf/renderer";
import type { ProposalOutput } from "./proposal-schema";
import { getMarket } from "@/lib/market-profiles";
import type { IntakeData, MarketId } from "@/types";

const INDIGO = "#4F46E5";
const AMBER = "#F59E0B";
const SLATE_900 = "#0F172A";
const SLATE_600 = "#475569";
const SLATE_300 = "#CBD5E1";
const SLATE_50 = "#F8FAFC";
const WHITE = "#FFFFFF";

const styles = StyleSheet.create({
  page: { fontFamily: "Helvetica", backgroundColor: WHITE, padding: 0 },
  cover: { flex: 1, backgroundColor: INDIGO, padding: 48 },
  coverTag: { color: AMBER, fontSize: 10, letterSpacing: 2, marginBottom: 32 },
  coverTitle: { color: WHITE, fontSize: 32, fontFamily: "Helvetica-Bold", marginBottom: 12, lineHeight: 1.2 },
  coverSub: { color: "#C7D2FE", fontSize: 12, marginBottom: 8 },
  coverDate: { color: "#A5B4FC", fontSize: 10, position: "absolute", bottom: 48, left: 48 },
  content: { flex: 1, padding: 48, backgroundColor: WHITE },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 13, fontFamily: "Helvetica-Bold", color: INDIGO, marginBottom: 10, paddingBottom: 4, borderBottom: `1 solid ${SLATE_300}` },
  bodyText: { fontSize: 9.5, color: SLATE_600, lineHeight: 1.6 },
  pullQuote: { backgroundColor: SLATE_50, borderLeft: `3 solid ${AMBER}`, padding: 16, marginBottom: 24 },
  pullQuoteText: { fontSize: 13, fontFamily: "Helvetica-Bold", color: SLATE_900, lineHeight: 1.5, fontStyle: "italic" },
  tableHeader: { flexDirection: "row", backgroundColor: INDIGO, paddingVertical: 6, paddingHorizontal: 8 },
  tableHeaderCell: { color: WHITE, fontSize: 8, fontFamily: "Helvetica-Bold" },
  tableRow: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 8, borderBottom: `0.5 solid ${SLATE_300}` },
  tableRowAlt: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 8, backgroundColor: SLATE_50, borderBottom: `0.5 solid ${SLATE_300}` },
  tableCell: { fontSize: 8.5, color: SLATE_600 },
  tableCellBold: { fontSize: 8.5, color: SLATE_900, fontFamily: "Helvetica-Bold" },
  scopeRow: { flexDirection: "row", alignItems: "flex-start", marginBottom: 6 },
  scopeDot: { width: 8, height: 8, borderRadius: 4, marginTop: 2, marginRight: 8 },
  phaseRow: { flexDirection: "row", marginBottom: 8 },
  phaseBadge: { backgroundColor: INDIGO, color: WHITE, fontSize: 7, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, marginRight: 10, minWidth: 60, textAlign: "center" },
  payRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottom: `0.5 solid ${SLATE_300}` },
  disclaimerBox: { backgroundColor: "#FFF7ED", borderRadius: 6, border: `0.5 solid ${AMBER}`, padding: 14, marginTop: 24 },
  disclaimerTitle: { fontSize: 8, fontFamily: "Helvetica-Bold", color: "#92400E", marginBottom: 4 },
  disclaimerText: { fontSize: 7.5, color: "#78350F", lineHeight: 1.6 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between" },
  footerText: { fontSize: 7.5, color: SLATE_300 },
  totalRow: { flexDirection: "row", paddingVertical: 7, paddingHorizontal: 8, backgroundColor: INDIGO },
  totalCell: { fontSize: 9, color: WHITE, fontFamily: "Helvetica-Bold" },
  subtotalRow: { flexDirection: "row", paddingVertical: 5, paddingHorizontal: 8, backgroundColor: "#EEF2FF" },
});

export async function buildProposalPDF(
  proposal: ProposalOutput,
  intake: IntakeData,
  marketId: MarketId,
  projectName: string
): Promise<Buffer> {
  const market = getMarket(marketId);
  const sym = proposal.boq_summary.currency_symbol;

  const fmt = (n: number) =>
    `${sym}${n.toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

  const footerDate = new Date().toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric",
  });

  const doc = (
    <Document title={`Proposal — ${projectName}`} author="Interior Design Studio">

      {/* ── Cover page ── */}
      <Page size="A4" style={styles.page}>
        <View style={styles.cover}>
          <Text style={styles.coverTag}>DESIGN PROPOSAL</Text>
          <Text style={styles.coverTitle}>{projectName}</Text>
          <Text style={styles.coverSub}>Prepared for: {intake.client_name}</Text>
          <Text style={styles.coverSub}>
            {intake.property_type} · {intake.total_area.toLocaleString()} {market.areaUnit} · {market.label}
          </Text>
          <Text style={styles.coverSub}>Budget tier: {intake.budget_tier}</Text>
          <Text style={styles.coverDate}>Prepared on {footerDate}</Text>
        </View>
      </Page>

      {/* ── Cover letter ── */}
      <Page size="A4" style={styles.page}>
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Letter from the Designer</Text>
            <Text style={styles.bodyText}>{proposal.cover_letter}</Text>
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>{projectName} — Proposal</Text>
          <Text style={styles.footerText}>{footerDate}</Text>
        </View>
      </Page>

      {/* ── Executive summary + vision + scope ── */}
      <Page size="A4" style={styles.page}>
        <View style={styles.content}>
          <View style={styles.pullQuote}>
            <Text style={styles.pullQuoteText}>&ldquo;{proposal.design_vision}&rdquo;</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Executive Summary</Text>
            <Text style={styles.bodyText}>{proposal.executive_summary}</Text>
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Scope of Work</Text>
            {proposal.scope_of_work.map((s) => (
              <View key={s.category} style={styles.scopeRow}>
                <View style={[styles.scopeDot, { backgroundColor: s.included ? INDIGO : SLATE_300 }]} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bodyText, { fontFamily: "Helvetica-Bold", color: SLATE_900 }]}>
                    {s.category}
                  </Text>
                  <Text style={styles.bodyText}>{s.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>{projectName} — Proposal</Text>
          <Text style={styles.footerText}>{footerDate}</Text>
        </View>
      </Page>

      {/* ── BOQ ── */}
      <Page size="A4" style={styles.page}>
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bill of Quantities — Summary</Text>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderCell, { flex: 4 }]}>Item</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1, textAlign: "right" }]}>Qty</Text>
              <Text style={[styles.tableHeaderCell, { flex: 1, textAlign: "center" }]}>Unit</Text>
              <Text style={[styles.tableHeaderCell, { flex: 2, textAlign: "right" }]}>Rate</Text>
              <Text style={[styles.tableHeaderCell, { flex: 2, textAlign: "right" }]}>Amount</Text>
            </View>
            {proposal.boq_summary.items.map((line, i) => (
              <View key={i} style={i % 2 === 0 ? styles.tableRow : styles.tableRowAlt}>
                <View style={{ flex: 4 }}>
                  <Text style={styles.tableCell}>{line.item}</Text>
                  {line.notes ? (
                    <Text style={[styles.tableCell, { color: SLATE_300, fontSize: 7.5 }]}>{line.notes}</Text>
                  ) : null}
                </View>
                <Text style={[styles.tableCell, { flex: 1, textAlign: "right" }]}>{line.quantity}</Text>
                <Text style={[styles.tableCell, { flex: 1, textAlign: "center" }]}>{line.unit}</Text>
                <Text style={[styles.tableCell, { flex: 2, textAlign: "right" }]}>{fmt(line.rate)}</Text>
                <Text style={[styles.tableCell, { flex: 2, textAlign: "right" }]}>{fmt(line.amount)}</Text>
              </View>
            ))}
            <View style={styles.subtotalRow}>
              <Text style={[styles.tableCellBold, { flex: 8 }]}>Subtotal</Text>
              <Text style={[styles.tableCellBold, { flex: 2, textAlign: "right" }]}>{fmt(proposal.boq_summary.subtotal)}</Text>
            </View>
            <View style={styles.subtotalRow}>
              <Text style={[styles.tableCell, { flex: 8 }]}>
                Contingency ({proposal.boq_summary.contingency_pct}%)
              </Text>
              <Text style={[styles.tableCell, { flex: 2, textAlign: "right" }]}>
                {fmt(proposal.boq_summary.contingency_amount)}
              </Text>
            </View>
            <View style={styles.totalRow}>
              <Text style={[styles.totalCell, { flex: 8 }]}>TOTAL ESTIMATED COST</Text>
              <Text style={[styles.totalCell, { flex: 2, textAlign: "right" }]}>{fmt(proposal.boq_summary.total)}</Text>
            </View>
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>{projectName} — Bill of Quantities</Text>
          <Text style={styles.footerText}>{footerDate}</Text>
        </View>
      </Page>

      {/* ── Timeline + Payment + Disclaimer ── */}
      <Page size="A4" style={styles.page}>
        <View style={styles.content}>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Project Timeline</Text>
            {proposal.timeline_milestones.map((m) => (
              <View key={m.phase} style={styles.phaseRow}>
                <Text style={styles.phaseBadge}>{m.duration_weeks}w</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bodyText, { fontFamily: "Helvetica-Bold", color: SLATE_900 }]}>
                    {m.phase}
                  </Text>
                  <Text style={styles.bodyText}>{m.description}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Schedule</Text>
            {proposal.payment_schedule.map((p) => (
              <View key={p.milestone} style={styles.payRow}>
                <View style={{ flex: 3 }}>
                  <Text style={[styles.bodyText, { color: SLATE_900 }]}>{p.milestone}</Text>
                  {p.notes ? (
                    <Text style={[styles.bodyText, { fontSize: 8, color: SLATE_300 }]}>{p.notes}</Text>
                  ) : null}
                </View>
                <Text style={styles.bodyText}>{p.percentage}%</Text>
                <Text style={[styles.tableCellBold, { textAlign: "right", flex: 1 }]}>{fmt(p.amount)}</Text>
              </View>
            ))}
          </View>
          <View style={styles.disclaimerBox}>
            <Text style={styles.disclaimerTitle}>ADVISORY DISCLAIMER</Text>
            <Text style={styles.disclaimerText}>{proposal.disclaimer}</Text>
          </View>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>{projectName} — Terms & Conditions</Text>
          <Text style={styles.footerText}>{footerDate}</Text>
        </View>
      </Page>

    </Document>
  );

  const instance = pdf(doc);
  const blob = await instance.toBlob();
  const arrayBuffer = await blob.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
