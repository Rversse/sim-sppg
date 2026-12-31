import { CustomSelect } from '@/components/ui/custom-select'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ImportConfirmationDialog } from '@/components/ui/import-confirmation-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { AlertTriangle, CheckCircle2, ClipboardPaste, Database, FileCheck2, History, LoaderCircle, Pencil, RefreshCw, RotateCcw, Save, ShieldAlert, X } from 'lucide-react'
import { isOperationalTypeAvailable } from '@/features/transactions/operational-policy'
import {
  defaultManualFlow,
  defaultOperationalType,
  normalizeMakerAccountNumber,
  normalizeMakerBank,
  normalizeMakerText,
  opsHarianPengawasSalaryRuleType,
  shouldAuditOpsHarianWithoutActiveMapping,
  findMappedNeutralAccountForLainLain,
  matchesMakerAccountRecipient,
  matchesMakerOperationalAccount,
  operationalRuleTypeForKind,
  parseMakerDocument,
  type MakerImportDraftRow,
  type MakerImportKind,
  type MakerManualFlow,
  type MakerOperationalType
} from '@/features/maker-import/maker-import-utils'
import { supabase } from '@/lib/supabase'
import { subscribeToRealtimeTables } from '@/lib/realtime-sync'
import { useToast } from '@/features/ui/toast-context'

type KitchenRef = { id: string; name: string; is_active: boolean; operational_recipient_name: string | null }
type AccountRef = {
  id: string
  name: string
  bank: string
  account_number: string | null
  account_category: string
  supplier_id: string | null
  income_suppliers:
    | { business_name: string | null; owner_name: string | null }
    | { business_name: string | null; owner_name: string | null }[]
    | null
}
type KitchenAccountRule = {
  kitchen_id: string
  account_id: string
  flow_type: string
}
type OperationalAccountRule = {
  id: string
  kitchen_id: string
  rule_type: string
  owner_name: string
  bank: string
  account_number: string
  mapping_status: 'active' | 'excluded'
  target_role: 'aslap' | 'akuntan' | 'pic_yayasan' | 'berkah_mandiri_putra' | 'supplier' | 'other' | null
}
type ImportReferences = {
  kitchens: KitchenRef[]
  accounts: AccountRef[]
  accountRules: KitchenAccountRule[]
  operationalRules: OperationalAccountRule[]
}
type ImportRowPayload = {
  transaction_date: string
  kitchen_id: string
  amount: number
  note: string | null
  line_number: number
  maker_kind: MakerImportKind
  disposition: 'import' | 'excluded'
  excluded_reason: string | null
  flow_type: 'income' | 'expense' | 'neutral' | 'ops_disbursement' | 'operational_disbursement' | null
  category: 'RAB' | 'GAS' | 'LAIN_LAIN' | 'OPS' | 'OPERATIONAL' | null
  operational_type: Exclude<MakerOperationalType, ''> | null
  account_id: string | null
  supplier_id: null
  destination_label: string | null
  maker_source_line: string
  maker_source_category: string
  maker_recipient_name: string | null
  maker_bank: string | null
  maker_account_number: string | null
  maker_details: string | null
  maker_manual_verified: boolean
}


type MakerAuditBatch = {
  id: string
  kitchen_id: string
  transaction_date: string
  created_at: string
  imported_count: number
  excluded_count: number
  excluded_total_amount: number | string
}

type MakerAuditRow = {
  id: string
  line_number: number
  raw_line: string
  maker_kind: string
  source_category: string
  recipient_name: string | null
  bank: string | null
  account_number: string | null
  amount: number | string | null
  revised_amount: number | string | null
  revised_by: string | null
  revised_at: string | null
  revision_note: string | null
  details: string | null
  exclusion_reason: string | null
  transaction_id: string | null
}

type MakerAuditRevision = {
  id: string
  original_amount: number | string
  previous_amount: number | string
  revised_amount: number | string
  revision_note: string
  actor_username: string
  actor_role: string
  created_at: string
}

const EMPTY_REFERENCES: ImportReferences = {
  kitchens: [],
  accounts: [],
  accountRules: [],
  operationalRules: []
}

type RowDisposition = { status: 'import' | 'excluded'; reason: string | null }

const moneyFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0
})

function formatAmount(value: number | null): string {
  return value === null ? '' : moneyFormatter.format(value)
}

function auditDateLabel(value: string): string {
  const date = new Date(value + 'T00:00:00')
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
}

function getAccountSupplier(account: AccountRef) {
  return Array.isArray(account.income_suppliers)
    ? account.income_suppliers[0]
    : account.income_suppliers
}

function getAccountLabel(account: AccountRef): string {
  const supplier = getAccountSupplier(account)
  return supplier?.business_name?.trim() || account.name
}

function getAccountOptionLabel(account: AccountRef): string {
  return getAccountLabel(account) + ' — ' + account.bank + ' / ' + (account.account_number || '-')
}

function accountNameMatchesRecipient(account: AccountRef, recipientName: string): boolean {
  const supplier = getAccountSupplier(account)
  return matchesMakerAccountRecipient(recipientName, {
    accountName: account.name,
    businessName: supplier?.business_name,
    ownerName: supplier?.owner_name
  })
}

function isKoperasiArutalaBniAccount(account: AccountRef): boolean {
  return normalizeMakerBank(account.bank) === 'BNI' &&
    normalizeMakerText(account.name) === 'koperasi arutala'
}

function isOpsHarianArutalaAccount(account: AccountRef, row: MakerImportDraftRow): boolean {
  // Resolve only against the selected kitchen's Neutral mapping; the mapped bank
  // may be BNI or BRI depending on the kitchen.
  return normalizeMakerText(account.name) === 'koperasi arutala' &&
    normalizeMakerAccountNumber(account.account_number) === normalizeMakerAccountNumber(row.accountNumber) &&
    normalizeMakerText(row.recipientName) === 'koperasi arutala' &&
    normalizeMakerBank(row.bank) === normalizeMakerBank(account.bank)
}

function operationalTargetRoleLabel(role: OperationalAccountRule['target_role']): string {
  switch (role) {
    case 'akuntan': return 'Akuntan'
    case 'aslap': return 'Aslap'
    case 'pic_yayasan': return 'PIC Yayasan'
    case 'berkah_mandiri_putra': return 'Berkah Mandiri Putra'
    case 'supplier': return 'Pihak Luar'
    case 'other': return 'OPS'
    default: return 'OPS'
  }
}

function getRowFlow(
  row: MakerImportDraftRow
): MakerManualFlow {
  return row.manualFlow || defaultManualFlow(row.kind)
}

function getRowOperationalType(
  row: MakerImportDraftRow
): MakerOperationalType {
  return row.operationalType || defaultOperationalType(row.kind)
}

function getOperationalRuleType(row: MakerImportDraftRow): string | null {
  // Most OPS HARIAN descriptions stay on the generic OPS mapping. The two
  // Pengawas salary descriptions are identified by their dedicated Data Rekening groups.
  return operationalRuleTypeForKind(
    row.kind,
    getRowOperationalType(row),
    row.details + ' ' + row.rawLine
  )
}

function getExpectedAccountFlow(row: MakerImportDraftRow): 'income' | 'neutral' | null {
  const flow = getRowFlow(row)
  if (flow === 'income') return 'income'
  if (flow === 'gas' || flow === 'neutral_lain_lain' || flow === 'neutral_ops_harian') return 'neutral'
  return null
}

function accountMatchesRow(
  account: AccountRef,
  row: MakerImportDraftRow
): boolean {
  const incomingAccountNumber = normalizeMakerAccountNumber(row.accountNumber)
  const mappedAccountNumber = normalizeMakerAccountNumber(account.account_number)
  const maskedSuffix = incomingAccountNumber.match(/^x{3,}(\d{4})$/i)?.[1]
  const accountNumberMatches = maskedSuffix
    ? mappedAccountNumber.endsWith(maskedSuffix)
    : mappedAccountNumber === incomingAccountNumber

  return (
    normalizeMakerBank(account.bank) === normalizeMakerBank(row.bank) &&
    accountNumberMatches
  )
}

function usesAutomaticRecipientMapping(row: MakerImportDraftRow): boolean {
  return [
    'sppg_rent',
    'relawan_salary',
    'security_salary',
    'pic_school',
    'pic_posyandu',
    'combined_pic_incentive',
    'vehicle_rent'
  ].includes(row.kind)
}

function operationalRuleMatchesRow(
  rule: OperationalAccountRule,
  row: MakerImportDraftRow
): boolean {
  return matchesMakerOperationalAccount(row.recipientName, row.bank, row.accountNumber, {
    ownerName: rule.owner_name,
    bank: rule.bank,
    accountNumber: rule.account_number
  })
}

function isOpsHarianVirtualAccount(row: MakerImportDraftRow): boolean {
  return row.kind === 'ops_harian' &&
    /(?:^|[·\s])VA(?:$|[·\s])/i.test(row.rawLine)
}

function getOpsHarianPengawasSalaryRuleType(
  row: MakerImportDraftRow
): 'gaji_akuntan' | 'gaji_ahli_gizi' | null {
  if (row.kind !== 'ops_harian') return null
  return opsHarianPengawasSalaryRuleType(row.details + ' ' + row.rawLine)
}

function isOpsHarianPengawasSalary(row: MakerImportDraftRow): boolean {
  return getOpsHarianPengawasSalaryRuleType(row) !== null
}

function getOpsHarianPengawasAuditReason(row: MakerImportDraftRow): string {
  return getOpsHarianPengawasSalaryRuleType(row) === 'gaji_akuntan'
    ? 'Gaji Pengawas Keuangan diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
    : 'Gaji Pengawas Gizi diblokir dari transaksi SIM-SPPG di semua dapur. Baris hanya disimpan untuk audit.'
}

function applyInitialMappings(
  rows: MakerImportDraftRow[],
  kitchenId: string,
  refs: ImportReferences
): MakerImportDraftRow[] {
  return rows.map((row) => {
    // A VA is routed by explicit Admin choice, not by an account-owner mapping.
    if (isOpsHarianVirtualAccount(row)) {
      return {
        ...row,
        manualFlow: 'ops_disbursement',
        operationalType: '',
        accountId: '',
        operationalRuleId: ''
      }
    }

    // Pengawas salaries are globally audit-only, regardless of the destination account.
    if (isOpsHarianPengawasSalary(row)) {
      return {
        ...row,
        manualFlow: 'ops_disbursement',
        operationalType: '',
        accountId: '',
        operationalRuleId: ''
      }
    }

    if (row.kind === 'lain_lain') {
      const neutralAccountIds = new Set(
        refs.accountRules
          .filter((rule) => rule.kitchen_id === kitchenId && (rule.flow_type === 'neutral' || rule.flow_type === 'income'))
          .map((rule) => rule.account_id)
      )
      const neutralCandidates = refs.accounts
        .filter((account) => neutralAccountIds.has(account.id))
        .map((account) => ({
          id: account.id,
          name: account.name,
          bank: account.bank,
          accountNumber: account.account_number,
          aliases: [getAccountLabel(account), getAccountSupplier(account)?.owner_name]
        }))
      const matchedNeutralAccount = findMappedNeutralAccountForLainLain(row, neutralCandidates)
      if (matchedNeutralAccount) {
        return {
          ...row,
          manualFlow: 'neutral_lain_lain',
          operationalType: '',
          accountId: matchedNeutralAccount.id,
          operationalRuleId: ''
        }
      }
      if (row.manualFlow === 'neutral_lain_lain') {
        row = { ...row, manualFlow: 'ops_disbursement', accountId: '', operationalRuleId: '' }
      }
    }

    // OPS HARIAN paid to the exact Koperasi Arutala BNI account is treated
    // like GAS: resolve the kitchen's neutral account mapping and import under OPS.
    if (row.kind === 'ops_harian') {
      const neutralArutalaAccountIds = new Set(
        refs.accountRules
          .filter((rule) => rule.kitchen_id === kitchenId && rule.flow_type === 'neutral')
          .map((rule) => rule.account_id)
      )
      const arutalaMatches = refs.accounts.filter((account) =>
        neutralArutalaAccountIds.has(account.id) &&
        isOpsHarianArutalaAccount(account, row)
      )
      if (arutalaMatches.length === 1) {
        return {
          ...row,
          manualFlow: 'neutral_ops_harian',
          operationalType: '',
          accountId: arutalaMatches[0].id,
          operationalRuleId: ''
        }
      }
    }

    // Other OPS HARIAN rows keep the existing operational-account mapping flow.
    // Exact "Ops Harian" notes import automatically; custom descriptions require
    // Admin verification and remain audit-only until verified.
    if (row.kind === 'ops_harian') {
      const opsRuleType = getOperationalRuleType(row) ?? 'ops_harian'
      const opsMatches = refs.operationalRules.filter((rule) =>
        rule.kitchen_id === kitchenId &&
        rule.rule_type === opsRuleType &&
        operationalRuleMatchesRow(rule, row)
      )
      if (opsMatches.length === 1) {
        return {
          ...row,
          manualFlow: 'ops_disbursement',
          operationalType: '',
          accountId: '',
          operationalRuleId: opsMatches[0].id
        }
      }
      if (row.manualFlow === 'neutral_ops_harian') {
        row = { ...row, manualFlow: 'ops_disbursement', accountId: '', operationalRuleId: '' }
      }
    }

    const flow = getRowFlow(row)
    if (flow === 'income' || flow === 'gas' || flow === 'neutral_ops_harian') {
      const requiredFlow = flow === 'income' ? 'income' : 'neutral'
      const mappedAccountIds = new Set(
        refs.accountRules
          .filter((rule) =>
            rule.kitchen_id === kitchenId && rule.flow_type === requiredFlow
          )
          .map((rule) => rule.account_id)
      )
      const matches = refs.accounts.filter((account) =>
        mappedAccountIds.has(account.id) && accountMatchesRow(account, row)
      )
      if (matches.length === 1) {
        return { ...row, accountId: matches[0].id }
      }
      return row
    }

    const ruleType = getOperationalRuleType(row)
    if (!ruleType) return row
    const matches = refs.operationalRules.filter((rule) =>
      rule.kitchen_id === kitchenId &&
      rule.rule_type === ruleType &&
      operationalRuleMatchesRow(rule, row)
    )
    return matches.length === 1
      ? { ...row, operationalRuleId: matches[0].id }
      : row
  })
}

function getRowDisposition(
  row: MakerImportDraftRow,
  kitchenId: string,
  refs: ImportReferences
): RowDisposition {
  if (isOpsHarianVirtualAccount(row)) {
    return row.manualDecision === 'block'
      ? {
          status: 'excluded',
          reason: 'Virtual Account dipilih untuk audit saja. Baris tetap disimpan tanpa membuat transaksi program.'
        }
      : { status: 'import', reason: null }
  }

  if (isOpsHarianPengawasSalary(row)) {
    return { status: 'excluded', reason: getOpsHarianPengawasAuditReason(row) }
  }

  if (row.kind === 'combined_payroll') {
    return {
      status: 'excluded',
      reason: 'Payroll gabungan dikecualikan dari transaksi program.'
    }
  }

  if (row.kind === 'lain_lain') {
    if (row.manualDecision === 'block') {
      return {
        status: 'excluded',
        reason: 'Diblokir manual oleh Admin. Baris hanya disimpan untuk audit dan tidak dibuat sebagai transaksi program.'
      }
    }
    if (row.manualDecision === 'pending') {
      return { status: 'import', reason: null }
    }
  }

  const flow = getRowFlow(row)
  const operationalType = getRowOperationalType(row)
  let ruleTypes: string[] = []

  if (flow === 'ops_disbursement') {
    ruleTypes = [getOperationalRuleType(row) ?? 'ops_harian']
  } else if (flow === 'operational_disbursement') {
    const ruleType = getOperationalRuleType(row)
    if (ruleType) ruleTypes = [ruleType]
    if (row.kind === 'lain_lain' && operationalType === 'pic_incentive') {
      ruleTypes = ['pic_incentive_school', 'pic_incentive_posyandu']
    }
  }

  if (ruleTypes.length === 0) return { status: 'import', reason: null }

  const matchingRules = refs.operationalRules.filter((rule) =>
    rule.kitchen_id === kitchenId &&
    ruleTypes.includes(rule.rule_type) &&
    operationalRuleMatchesRow(rule, row)
  )

  const hasActiveMatch = matchingRules.some((rule) => rule.mapping_status === 'active')
  if (shouldAuditOpsHarianWithoutActiveMapping(row.kind, hasActiveMatch)) {
    if (matchingRules.length > 0) {
      return {
        status: 'excluded',
        reason: 'Mapping Data Rekening ditandai Dikecualikan. Baris tetap masuk riwayat audit, tetapi tidak dibuat sebagai transaksi SIM-SPPG.'
      }
    }

    const expectedType = ruleTypes[0] ?? 'ops_harian'
    return {
      status: 'excluded',
      reason: 'Mapping ' + expectedType + ' untuk rekening ini belum tersedia atau tidak cocok di Data Rekening. Baris hanya disimpan untuk audit.'
    }
  }

  if (matchingRules.length > 0 && !hasActiveMatch) {
    return {
      status: 'excluded',
      reason: 'Mapping Data Rekening ditandai Dikecualikan. Baris tetap masuk riwayat audit, tetapi tidak dibuat sebagai transaksi SIM-SPPG.'
    }
  }

  return { status: 'import', reason: null }
}
function getExcludedBaselineValidation(
  row: MakerImportDraftRow,
  kitchenId: string,
  transactionDate: string,
  refs: ImportReferences
): { errors: string[]; confirmations: string[]; account?: AccountRef; operationalRule?: OperationalAccountRule } {
  const errors: string[] = []
  if (!kitchenId || !refs.kitchens.some((item) => item.id === kitchenId)) errors.push('Pilih dapur yang terdaftar di database.')
  if (!transactionDate) errors.push('Tanggal transaksi belum valid.')
  if (row.amount === null || !Number.isSafeInteger(row.amount) || row.amount <= 0) errors.push('Nominal sumber harus berupa bilangan bulat lebih dari 0.')
  return { errors, confirmations: [] }
}

function getValidation(
  row: MakerImportDraftRow,
  kitchenId: string,
  transactionDate: string,
  refs: ImportReferences
): { errors: string[]; confirmations: string[]; account?: AccountRef; operationalRule?: OperationalAccountRule } {
  const errors: string[] = []
  const confirmations: string[] = []
  const kitchen = refs.kitchens.find((item) => item.id === kitchenId)
  const flow = getRowFlow(row)
  const operationalType = getRowOperationalType(row)

  if (!kitchenId || !kitchen) {
    errors.push('Pilih dapur yang terdaftar di database.')
  }
  if (!transactionDate) errors.push('Tanggal transaksi belum valid.')
  if (row.amount === null || !Number.isSafeInteger(row.amount) || row.amount <= 0) {
    errors.push('Nominal harus berupa bilangan bulat lebih dari 0.')
  }

  // Audit-only Pengawas rows need valid batch identity/date/amount, but no active
  // recipient mapping or manual approval because they can never become transactions.
  if (isOpsHarianPengawasSalary(row)) {
    return getExcludedBaselineValidation(row, kitchenId, transactionDate, refs)
  }

  let matchedAccount: AccountRef | undefined
  let matchedOperationalRule: OperationalAccountRule | undefined

  // An approved OPS HARIAN VA is a generic OPS disbursement for this kitchen.
  // Do not require a named recipient or an Akuntan/Aslap account rule.
  if (isOpsHarianVirtualAccount(row)) {
    return { errors, confirmations }
  }

  if (flow === 'income' || flow === 'gas' || flow === 'neutral_lain_lain' || flow === 'neutral_ops_harian') {
    const expectedFlow = flow === 'income' ? 'income' : 'neutral'
    const ruleAccountIds = new Set(
      refs.accountRules
        .filter((rule) =>
          rule.kitchen_id === kitchenId && (
            rule.flow_type === expectedFlow ||
            (flow === 'neutral_lain_lain' && rule.flow_type === 'income')
          )
        )
        .map((rule) => rule.account_id)
    )

    if (flow === 'gas') {
      // GAS resolves against the selected kitchen's mapped Neutral Arutala account (BNI or BRI).
      const automaticMatches = refs.accounts.filter((account) =>
        ruleAccountIds.has(account.id) &&
        normalizeMakerText(account.name) === 'koperasi arutala' &&
        accountMatchesRow(account, row)
      )
      matchedAccount = automaticMatches.length === 1 ? automaticMatches[0] : undefined
      if (!matchedAccount) {
        errors.push(automaticMatches.length === 0
          ? 'Rekening GAS tidak cocok dengan mapping Neutral Koperasi Arutala untuk dapur ini.'
          : 'Mapping GAS Arutala tidak tunggal untuk dapur ini. Periksa mapping Neutral di database.')
      }
    } else {
      matchedAccount = refs.accounts.find((account) => account.id === row.accountId)
      if (!matchedAccount || !ruleAccountIds.has(matchedAccount.id)) {
        errors.push(flow === 'income'
          ? 'Rekening ini belum dimapping sebagai RAB - Pencairan untuk dapur terpilih.'
          : flow === 'neutral_ops_harian'
            ? 'Rekening OPS HARIAN custom belum dimapping sebagai rekening netral untuk dapur terpilih.'
            : 'Rekening Lain-lain belum dimapping sebagai rekening netral untuk dapur terpilih.')
      } else if (
        flow === 'neutral_lain_lain' &&
        !isKoperasiArutalaBniAccount(matchedAccount)
      ) {
        errors.push('Lain-lain hanya boleh Allow ke Koperasi Arutala BNI, Akuntan, atau Aslap.')
      }
    }

    if (matchedAccount && !accountMatchesRow(matchedAccount, row)) {
      errors.push('Bank - nomor rekening pada draft tidak sama dengan mapping database. Periksa data sumber.')
    } else if (matchedAccount && !accountNameMatchesRecipient(matchedAccount, row.recipientName)) {
      confirmations.push('Nama penerima berbeda dari nama rekening di database.')
    }

  } else if (flow === 'operational_disbursement') {
    if (row.kind === 'lain_lain' && ['sppg_rent', 'relawan_salary', 'pic_incentive'].includes(operationalType)) {
      const expectedPic = kitchen?.operational_recipient_name?.trim() ?? ''
      if (!expectedPic) {
        errors.push('Nama PIC Yayasan belum diisi di master dapur.')
      } else if (normalizeMakerText(row.recipientName) !== normalizeMakerText(expectedPic)) {
        errors.push('Nama penerima transaksi manual harus sama dengan PIC Yayasan (' + expectedPic + '). Koreksi sumber di Maker.')
      }
    }

    if (!operationalType) {
      errors.push('Pilih jenis pencairan operasional.')
    } else if (kitchen && !isOperationalTypeAvailable(kitchen.name, operationalType, transactionDate)) {
      errors.push('Jenis operasional ini tidak tersedia untuk dapur/tanggal tersebut.')
    }

    const ruleType = getOperationalRuleType(row)
    if (row.kind === 'combined_pic_incentive') {
      // A combined PIC source amount is recorded once under PIC Sekolah.
      // PIC Posyandu mapping is intentionally not required and no second transaction is created.
      const schoolMatches = refs.operationalRules.filter((rule) =>
        rule.kitchen_id === kitchenId &&
        rule.rule_type === 'pic_incentive_school' &&
        rule.mapping_status === 'active' &&
        operationalRuleMatchesRow(rule, row)
      )
      matchedOperationalRule = schoolMatches.length === 1 ? schoolMatches[0] : undefined
      if (!matchedOperationalRule) {
        errors.push(
          'Mapping aktif Insentif PIC Sekolah tidak ditemukan atau ambigu untuk rekening gabungan.'
        )
      }
    } else if (usesAutomaticRecipientMapping(row)) {
      const matches = refs.operationalRules.filter((rule) =>
        rule.kitchen_id === kitchenId &&
        rule.rule_type === ruleType &&
        operationalRuleMatchesRow(rule, row)
      )
      matchedOperationalRule = matches.length === 1 ? matches[0] : undefined
    } else if (ruleType && row.operationalRuleId) {
      matchedOperationalRule = refs.operationalRules.find((rule) =>
        rule.id === row.operationalRuleId &&
        rule.kitchen_id === kitchenId &&
        rule.rule_type === ruleType
      )
    }

    if (!matchedOperationalRule) {
      errors.push(usesAutomaticRecipientMapping(row)
        ? 'Mapping aktif berdasarkan nama penerima, bank, nomor rekening, dan jenis pencairan tidak ditemukan atau ambigu.'
        : 'Mapping rekening operasional belum cocok. Pilih mapping database yang sesuai.')
    } else if (!operationalRuleMatchesRow(matchedOperationalRule, row)) {
      errors.push('Nama penerima, bank, atau nomor rekening berbeda dari mapping operasional database. Periksa identitas sumber.')
    } else if (
      normalizeMakerText(matchedOperationalRule.owner_name) !==
      normalizeMakerText(row.recipientName)
    ) {
      errors.push('Nama penerima tidak sama dengan pemilik rekening pada mapping operasional database. Baris ini tidak dapat diimpor.')
    }
  } else if (flow === 'ops_disbursement') {
    const matchingOpsRules = refs.operationalRules.filter((rule) =>
      rule.kitchen_id === kitchenId &&
      rule.rule_type === 'ops_harian' &&
      rule.mapping_status === 'active' &&
      operationalRuleMatchesRow(rule, row)
    )
    const opsMatches = matchingOpsRules.filter((rule) =>
      row.kind !== 'lain_lain' || rule.target_role === 'akuntan' || rule.target_role === 'aslap'
    )
    matchedOperationalRule = opsMatches.length === 1 ? opsMatches[0] : undefined
    if (opsMatches.length !== 1) {
      errors.push(row.kind === 'lain_lain'
        ? opsMatches.length === 0
          ? 'Lain-lain hanya bisa Allow jika rekening terdeteksi sebagai Akuntan, Aslap, atau Koperasi Arutala BNI.'
          : 'Mapping Akuntan - Aslap lebih dari satu untuk rekening ini. Periksa mapping aktif di database.'
        : opsMatches.length === 0
          ? 'Rekening OPS HARIAN belum cocok dengan mapping aktif di Data Rekening.'
          : 'Mapping rekening OPS HARIAN lebih dari satu. Periksa mapping aktif di Data Rekening.')
    }
  }

  if (confirmations.length > 0 && !row.verified) {
    // Confirmation is explicitly required for name discrepancies and manual rows.
  } else if (confirmations.length > 0 && row.verified) {
    // The admin has reviewed these non-account-number discrepancies.
  }

  return { errors, confirmations, account: matchedAccount, operationalRule: matchedOperationalRule }
}

function effectiveDatabaseFlow(row: MakerImportDraftRow): {
  flow_type: ImportRowPayload['flow_type'] | null
  category: ImportRowPayload['category'] | null
  operational_type: ImportRowPayload['operational_type']
} {
  const flow = getRowFlow(row)
  if (flow === 'income') {
    return { flow_type: 'income', category: 'RAB', operational_type: null }
  }
  if (flow === 'ops_real') {
    return { flow_type: 'expense', category: 'OPS', operational_type: null }
  }
  if (flow === 'gas') {
    return { flow_type: 'neutral', category: 'GAS', operational_type: null }
  }
  if (flow === 'neutral_lain_lain') {
    const isArutala = normalizeMakerText(row.recipientName) === 'koperasi arutala' &&
      normalizeMakerBank(row.bank) === 'BNI' &&
      normalizeMakerAccountNumber(row.accountNumber) === '1985322260'
    return { flow_type: 'neutral', category: isArutala ? 'OPS' : 'LAIN_LAIN', operational_type: null }
  }
  if (flow === 'neutral_ops_harian') {
    return { flow_type: 'neutral', category: 'OPS', operational_type: null }
  }
  if (flow === 'ops_disbursement') {
    return { flow_type: 'ops_disbursement', category: 'OPS', operational_type: null }
  }
  if (flow === 'operational_disbursement') {
    const operationalType = getRowOperationalType(row)
    if (operationalType) {
      return {
        flow_type: 'operational_disbursement',
        category: 'OPERATIONAL',
        operational_type: operationalType
      }
    }
  }
  return { flow_type: null, category: null, operational_type: null }
}

export function MakerImportPage() {
  const { success: toastSuccess } = useToast()
  const [refs, setRefs] = useState<ImportReferences>(EMPTY_REFERENCES)
  const [loadingRefs, setLoadingRefs] = useState(true)
  const [refsError, setRefsError] = useState('')
  const [sourceText, setSourceText] = useState('')
  const [draftReady, setDraftReady] = useState(false)
  const [kitchenId, setKitchenId] = useState('')
  const [transactionDate, setTransactionDate] = useState('')
  const [sourceKitchenName, setSourceKitchenName] = useState('')
  const [sourceDate, setSourceDate] = useState('')
  const [rows, setRows] = useState<MakerImportDraftRow[]>([])
  const [parseError, setParseError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [checkingDuplicates, setCheckingDuplicates] = useState(false)
  const [duplicateRows, setDuplicateRows] = useState<Record<string, string>>({})
  const [duplicateBatch, setDuplicateBatch] = useState(false)
  const [duplicateBatchMessage, setDuplicateBatchMessage] = useState('')
  const [duplicateCheckError, setDuplicateCheckError] = useState('')
  const [auditKitchenId, setAuditKitchenId] = useState('')
  const [auditTransactionDate, setAuditTransactionDate] = useState('')
  const [auditBatches, setAuditBatches] = useState<MakerAuditBatch[]>([])
  const [auditBatchesLoading, setAuditBatchesLoading] = useState(false)
  const [auditBatchesHasMore, setAuditBatchesHasMore] = useState(false)
  const [auditBatchesLoadingMore, setAuditBatchesLoadingMore] = useState(false)
  const [auditRows, setAuditRows] = useState<MakerAuditRow[]>([])
  const [auditRowsLoading, setAuditRowsLoading] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [selectedAuditBatchId, setSelectedAuditBatchId] = useState('')
  const [editingAuditRowId, setEditingAuditRowId] = useState('')
  const [auditAmountDraft, setAuditAmountDraft] = useState('')
  const [auditRevisionNote, setAuditRevisionNote] = useState('')
  const [auditSaving, setAuditSaving] = useState(false)
  const [auditHistoryRowId, setAuditHistoryRowId] = useState('')
  const [auditHistoryRows, setAuditHistoryRows] = useState<MakerAuditRevision[]>([])
  const [auditHistoryLoading, setAuditHistoryLoading] = useState(false)

  const auditBatchRequestRef = useRef(0)

  const refreshAuditBatches = useCallback(async (
    kitchenId = auditKitchenId,
    transactionDate = auditTransactionDate
  ) => {
    const requestId = ++auditBatchRequestRef.current
    if (!kitchenId || !transactionDate) {
      setAuditBatches([])
      setAuditBatchesHasMore(false)
      setSelectedAuditBatchId('')
      setAuditRows([])
      setAuditBatchesLoading(false)
      return
    }
    setAuditBatchesLoading(true)
    setAuditError('')
    setSelectedAuditBatchId('')
    setAuditRows([])
    try {
      const { data, error } = await supabase
        .from('maker_import_batches')
        .select('id,kitchen_id,transaction_date,created_at,imported_count,excluded_count,excluded_total_amount')
        .eq('kitchen_id', kitchenId)
        .eq('transaction_date', transactionDate)
        .gt('excluded_count', 0)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(0, 74)
      if (error) throw error
      if (requestId !== auditBatchRequestRef.current) return
      const batches = (data ?? []) as MakerAuditBatch[]
      setAuditBatches(batches)
      setAuditBatchesHasMore(batches.length === 75)
    } catch (error) {
      if (requestId === auditBatchRequestRef.current) {
        setAuditError(error instanceof Error ? error.message : 'Gagal memuat riwayat Audit Maker.')
      }
    } finally {
      if (requestId === auditBatchRequestRef.current) setAuditBatchesLoading(false)
    }
  }, [auditKitchenId, auditTransactionDate])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void refreshAuditBatches()
    }, 0)

    return () => window.clearTimeout(timeoutId)
  }, [refreshAuditBatches])

  async function loadMoreAuditBatches() {
    if (auditBatchesLoadingMore || !auditBatchesHasMore || !auditKitchenId || !auditTransactionDate) return
    setAuditBatchesLoadingMore(true)
    setAuditError('')
    try {
      const start = auditBatches.length
      const { data, error } = await supabase
        .from('maker_import_batches')
        .select('id,kitchen_id,transaction_date,created_at,imported_count,excluded_count,excluded_total_amount')
        .eq('kitchen_id', auditKitchenId)
        .eq('transaction_date', auditTransactionDate)
        .gt('excluded_count', 0)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(start, start + 74)
      if (error) throw error
      const nextBatches = (data ?? []) as MakerAuditBatch[]
      setAuditBatches((current) => [...current, ...nextBatches])
      setAuditBatchesHasMore(nextBatches.length === 75)
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Gagal memuat batch Audit berikutnya.')
    } finally {
      setAuditBatchesLoadingMore(false)
    }
  }

  async function openAuditBatch(batchId: string) {
    setSelectedAuditBatchId(batchId)
    setAuditRows([])
    setAuditHistoryRowId('')
    setAuditHistoryRows([])
    setEditingAuditRowId('')
    setAuditError('')
    setAuditRowsLoading(true)
    try {
      const { data, error } = await supabase
        .from('maker_import_batch_rows')
        .select('id,line_number,raw_line,maker_kind,source_category,recipient_name,bank,account_number,amount,revised_amount,revised_by,revised_at,revision_note,details,exclusion_reason,transaction_id')
        .eq('batch_id', batchId)
        .eq('disposition', 'excluded')
        .order('line_number', { ascending: true })
      if (error) throw error
      setAuditRows((data ?? []) as MakerAuditRow[])
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Gagal memuat baris Audit Maker.')
    } finally {
      setAuditRowsLoading(false)
    }
  }

  async function openAuditRevisionHistory(rowId: string) {
    if (auditHistoryRowId === rowId) {
      setAuditHistoryRowId('')
      setAuditHistoryRows([])
      return
    }
    setAuditHistoryRowId(rowId)
    setAuditHistoryRows([])
    setAuditHistoryLoading(true)
    setAuditError('')
    try {
      const { data, error } = await supabase
        .from('maker_import_audit_revisions')
        .select('id,original_amount,previous_amount,revised_amount,revision_note,actor_username,actor_role,created_at')
        .eq('maker_import_batch_row_id', rowId)
        .order('created_at', { ascending: false })
      if (error) throw error
      setAuditHistoryRows((data ?? []) as MakerAuditRevision[])
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Gagal memuat riwayat revisi Audit.')
    } finally {
      setAuditHistoryLoading(false)
    }
  }

  function startAuditRevision(row: MakerAuditRow) {
    setEditingAuditRowId(row.id)
    setAuditAmountDraft(String(row.revised_amount ?? row.amount ?? ''))
    setAuditRevisionNote('')
    setAuditError('')
  }

  async function saveAuditRevision(rowId: string) {
    const amount = Number(auditAmountDraft.replace(/[^0-9]/g, ''))
    const note = auditRevisionNote.trim()
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      setAuditError('Nominal revisi harus berupa bilangan bulat lebih besar dari 0.')
      return
    }
    if (note.length < 3 || note.length > 500) {
      setAuditError('Catatan revisi wajib diisi minimal 3 dan maksimal 500 karakter.')
      return
    }

    setAuditSaving(true)
    setAuditError('')
    try {
      const { error } = await supabase.rpc('revise_maker_audit_amount', {
        p_row_id: rowId,
        p_revised_amount: amount,
        p_revision_note: note
      })
      if (error) throw error

      setEditingAuditRowId('')
      setAuditAmountDraft('')
      setAuditRevisionNote('')
      toastSuccess('Nominal Audit direvisi', 'Nominal asli Maker tetap tersimpan dan perubahan masuk ke riwayat revisi.')

      try {
        const { data, error: rowsError } = await supabase
          .from('maker_import_batch_rows')
          .select('id,line_number,raw_line,maker_kind,source_category,recipient_name,bank,account_number,amount,revised_amount,revised_by,revised_at,revision_note,details,exclusion_reason,transaction_id')
          .eq('batch_id', selectedAuditBatchId)
          .eq('disposition', 'excluded')
          .order('line_number', { ascending: true })
        if (rowsError) throw rowsError
        setAuditRows((data ?? []) as MakerAuditRow[])
      } catch {
        setAuditError('Revisi berhasil disimpan, tetapi tampilan detail belum berhasil dimuat ulang. Pilih batch ini kembali untuk menyegarkan data.')
      }

      if (auditHistoryRowId === rowId) {
        try {
          const { data: revisions, error: revisionError } = await supabase
            .from('maker_import_audit_revisions')
            .select('id,original_amount,previous_amount,revised_amount,revision_note,actor_username,actor_role,created_at')
            .eq('maker_import_batch_row_id', rowId)
            .order('created_at', { ascending: false })
          if (revisionError) throw revisionError
          setAuditHistoryRows((revisions ?? []) as MakerAuditRevision[])
        } catch {
          setAuditError('Revisi berhasil disimpan, tetapi riwayat perubahan belum berhasil dimuat ulang.')
        }
      }
    } catch (error) {
      setAuditError(error instanceof Error ? error.message : 'Gagal menyimpan revisi nominal Audit.')
    } finally {
      setAuditSaving(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    async function loadReferences(showLoading = true) {
      if (showLoading) setLoadingRefs(true)
      setRefsError('')
      try {
        const [kitchensResult, accountsResult, accountRulesResult, operationalRulesResult] =
          await Promise.all([
            supabase.from('kitchens').select('id,name,is_active,operational_recipient_name').eq('is_active', true).order('name'),
            supabase
              .from('accounts')
              .select('id,name,bank,account_number,account_category,supplier_id,income_suppliers!accounts_supplier_id_fkey(business_name,owner_name)')
              .eq('account_category', 'supplier')
              .order('name'),
            supabase.from('kitchen_account_rules').select('kitchen_id,account_id,flow_type'),
            supabase
              .from('kitchen_operational_account_rules')
              .select('id,kitchen_id,rule_type,owner_name,bank,account_number,mapping_status,target_role')
              .eq('is_active', true)
          ])

        const failed = [
          kitchensResult.error,
          accountsResult.error,
          accountRulesResult.error,
          operationalRulesResult.error
        ].find(Boolean)
        if (failed) throw failed

        if (cancelled) return
        const nextRefs: ImportReferences = {
          kitchens: (kitchensResult.data ?? []) as KitchenRef[],
          accounts: (accountsResult.data ?? []) as AccountRef[],
          accountRules: (accountRulesResult.data ?? []) as KitchenAccountRule[],
          operationalRules: (operationalRulesResult.data ?? []) as OperationalAccountRule[]
        }
        setRefs(nextRefs)
      } catch (error) {
        if (!cancelled) {
          setRefsError(error instanceof Error ? error.message : 'Gagal mengambil mapping dari database.')
        }
      } finally {
        if (!cancelled && showLoading) setLoadingRefs(false)
      }
    }
    void loadReferences()
    const unsubscribeRealtime = subscribeToRealtimeTables(
      'maker-import-references-live',
      [
        { table: 'kitchens' },
        { table: 'accounts' },
        { table: 'kitchen_account_rules' },
        { table: 'kitchen_operational_account_rules' },
        { table: 'maker_master_data_version' }
      ],
      () => { void loadReferences(false) }
    )
    return () => {
      cancelled = true
      unsubscribeRealtime()
    }
  }, [])

  const activeKitchen = refs.kitchens.find((item) => item.id === kitchenId)

  async function handleParse() {
    setParseError('')
    setSaveError('')
    setDuplicateRows({})
    setDuplicateBatchMessage('')
    setDuplicateCheckError('')
    setCheckingDuplicates(false)

    const parsed = parseMakerDocument(sourceText)
    if (parsed.error) {
      setDraftReady(false)
      setParseError(parsed.error)
      setRows([])
      setSourceKitchenName('')
      setSourceDate('')
      setDuplicateRows({})
      setDuplicateBatchMessage('')
      setDuplicateCheckError('')
      return
    }
    setCheckingDuplicates(true)
    setSourceKitchenName(parsed.kitchenName)
    setSourceDate(parsed.transactionDate)

    const matchingKitchen = refs.kitchens.find(
      (kitchen) => normalizeMakerText(kitchen.name) === normalizeMakerText(parsed.kitchenName)
    )
    const selectedKitchenId = matchingKitchen?.id ?? ''
    const initialRows = applyInitialMappings(parsed.rows, selectedKitchenId, refs)
    setKitchenId(selectedKitchenId)
    setTransactionDate(parsed.transactionDate)
    setRows(initialRows)
    setDraftReady(true)
    if (!matchingKitchen) {
      setParseError('Nama dapur "' + parsed.kitchenName + '" belum cocok dengan dapur aktif di database. Pilih dapur yang benar pada preview.')
    }

  }

  function updateRow(id: string, patch: Partial<MakerImportDraftRow>) {
    setRows((current) => current.map((row) => row.id === id ? { ...row, ...patch } : row))
    setSaveError('')
  }

  function handleKitchenChange(nextKitchenId: string) {
    setKitchenId(nextKitchenId)
    setRows((current) => applyInitialMappings(
      current.map((row) => ({
        ...row,
        accountId: '',
        operationalRuleId: '',
        verified: false,
        manualDecision: row.kind === 'lain_lain' || isOpsHarianVirtualAccount(row) ? 'pending' : row.manualDecision
      })),
      nextKitchenId,
      refs
    ))
  }

  function chooseAccount(row: MakerImportDraftRow, accountId: string) {
    const account = refs.accounts.find((item) => item.id === accountId)
    if (!account) {
      updateRow(row.id, { accountId: '', verified: false })
      return
    }
    updateRow(row.id, { accountId: account.id, verified: false })
  }

  function chooseOperationalRule(row: MakerImportDraftRow, ruleId: string) {
    const rule = refs.operationalRules.find((item) =>
      item.id === ruleId && item.kitchen_id === kitchenId
    )
    if (!rule) {
      updateRow(row.id, { operationalRuleId: '', verified: false })
      return
    }
    updateRow(row.id, { operationalRuleId: rule.id, verified: false })
  }

  function decideManualRow(row: MakerImportDraftRow, decision: 'allow' | 'block') {
    updateRow(row.id, { manualDecision: decision, verified: false })
  }

  const checks = useMemo(() => rows.map((row) => {
    const disposition = getRowDisposition(row, kitchenId, refs)
    const validation = disposition.status === 'excluded'
      ? getExcludedBaselineValidation(row, kitchenId, transactionDate, refs)
      : getValidation(row, kitchenId, transactionDate, refs)
    return { row, validation, flowInfo: effectiveDatabaseFlow(row), disposition }
  }), [rows, kitchenId, transactionDate, refs])

  useEffect(() => {
    if (!draftReady || !transactionDate || !sourceText.trim()) return

    let cancelled = false
    const timer = window.setTimeout(async () => {
      setCheckingDuplicates(true)
      setDuplicateRows({})
      setDuplicateBatchMessage('')
      setDuplicateCheckError('')
      setDuplicateBatch(false)
      try {
        const normalizedSourceText = sourceText.replace(/\r\n?/g, '\n').trim()
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(normalizedSourceText)
        )
        const contentHash = Array.from(new Uint8Array(digest))
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('')
        const batchResult = await supabase
          .from('maker_import_batches')
          .select('id')
          .eq('content_hash', contentHash)
          .maybeSingle()
        if (batchResult.error) throw batchResult.error
        if (batchResult.data && !cancelled) {
          setDuplicateBatch(true)
          setDuplicateBatchMessage('Dokumen Maker ini sudah pernah diimpor. Tidak bisa diposting ulang.')
        }

        if (!kitchenId) return
        const transactionResult = await supabase
          .from('transactions')
          .select('id,flow_type,category,amount,note,account_id,destination_label,operational_type')
          .eq('transaction_date', transactionDate)
          .eq('kitchen_id', kitchenId)
        if (transactionResult.error) throw transactionResult.error
        type ExistingMakerTransaction = {
          id: string
          flow_type: string
          category: string
          amount: number | string
          note: string | null
          account_id: string | null
          destination_label: string | null
          operational_type: string | null
        }
        const existing = (transactionResult.data ?? []) as ExistingMakerTransaction[]
        const existingMakerRowsResult = existing.length
          ? await supabase
            .from('maker_import_batch_rows')
            .select('transaction_id,maker_kind')
            .in('transaction_id', existing.map((item) => item.id))
          : { data: [], error: null }
        if (existingMakerRowsResult.error) throw existingMakerRowsResult.error
        const existingMakerKindByTransactionId = new Map<string, string>(
          (existingMakerRowsResult.data ?? []).map((item) => [item.transaction_id, item.maker_kind] as [string, string])
        )
        const reasons: Record<string, string> = {}
        const seen = new Map<string, MakerImportDraftRow>()
        const selectedKitchenName = refs.kitchens.find((item) => item.id === kitchenId)?.name ?? ''

        for (const { row, validation, flowInfo, disposition } of checks) {
          if (disposition.status !== 'import' || row.amount === null) continue
          if ((row.kind === 'lain_lain' || isOpsHarianVirtualAccount(row)) && row.manualDecision !== 'allow') continue
          if (!flowInfo.flow_type || !flowInfo.category) continue
          const flow = flowInfo.flow_type
          const isIncome = flow === 'income'
          const isGas = flow === 'neutral'
          const isOps = flow === 'ops_disbursement'
          const isOperational = flow === 'operational_disbursement'
          const accountId = isIncome ? row.accountId : isGas ? (validation.account?.id ?? row.accountId) : null
          const rolePrefix: Record<string, string> = {
            aslap: 'Aslap',
            akuntan: 'Akuntan',
            pic_yayasan: 'PIC Yayasan',
            berkah_mandiri_putra: 'Berkah Mandiri Putra',
            supplier: 'Pihak Luar',
            other: 'OPS'
          }
          const isVirtualAccount = isOpsHarianVirtualAccount(row)
          const destinationLabel = isOps
            ? isVirtualAccount
              ? 'OPS ' + selectedKitchenName
              : (rolePrefix[validation.operationalRule?.target_role ?? ''] ?? 'Akuntan') + ' ' + selectedKitchenName
            : null
          const candidate = {
            flow_type: flow,
            category: flowInfo.category,
            amount: row.amount,
            note: isOps ? (row.details.trim() || 'Ops Harian') : null,
            account_id: accountId,
            destination_label: destinationLabel,
            operational_type: isOperational ? flowInfo.operational_type : null
          }
          const existingMatch = existing.find((item) =>
            item.flow_type === candidate.flow_type &&
            item.category === candidate.category &&
            Number(item.amount) === candidate.amount &&
            (candidate.flow_type === 'income' || candidate.flow_type === 'neutral'
              ? item.account_id === candidate.account_id
              : candidate.flow_type === 'ops_disbursement'
                ? item.destination_label === candidate.destination_label && item.account_id === null &&
                (!isVirtualAccount || item.note === candidate.note)
                : candidate.flow_type === 'operational_disbursement'
                  ? item.operational_type === candidate.operational_type &&
                    (
                      candidate.operational_type !== 'pic_incentive' ||
                      !['pic_school', 'pic_posyandu'].includes(existingMakerKindByTransactionId.get(item.id) ?? '') ||
                      existingMakerKindByTransactionId.get(item.id) === row.kind
                    )
                  : item.account_id === null)
          )
          if (existingMatch) {
            reasons[row.id] = 'Tanggal, dapur, jenis, rekening - tujuan, dan nominal sama dengan transaksi yang sudah ada.'
          }

          const key = [
            candidate.flow_type,
            candidate.category,
            candidate.amount,
            candidate.flow_type === 'income' || candidate.flow_type === 'neutral'
              ? candidate.account_id ?? ''
              : candidate.flow_type === 'ops_disbursement'
                ? candidate.destination_label ?? ''
                : candidate.operational_type === 'pic_incentive'
                ? [candidate.operational_type, row.kind].join('|')
                : candidate.operational_type ?? ''
          ].join('|')
          const prior = seen.get(key)
          if (prior) {
            reasons[row.id] = 'Transaksi ini berulang pada dokumen yang sama; periksa baris ' + prior.lineNumber + '.'
            reasons[prior.id] = reasons[prior.id] || 'Transaksi ini berulang pada dokumen yang sama; periksa baris ' + row.lineNumber + '.'
          } else {
            seen.set(key, row)
          }
        }

        if (!cancelled) setDuplicateRows(reasons)
      } catch (duplicateError) {
        if (!cancelled) setDuplicateCheckError(duplicateError instanceof Error ? duplicateError.message : 'Gagal memeriksa duplikat sebelum impor.')
      } finally {
        if (!cancelled) setCheckingDuplicates(false)
      }
    }, 300)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [draftReady, sourceText, kitchenId, transactionDate, checks, refs])

  const totalAmount = rows.reduce((total, row) => total + (row.amount ?? 0), 0)
  const excludedChecks = checks.filter(({ disposition }) => disposition.status === 'excluded')
  const pendingManualChecks = checks.filter(({ row }) =>
    (row.kind === 'lain_lain' || isOpsHarianVirtualAccount(row)) && row.manualDecision === 'pending'
  )
  const importableChecks = checks.filter(({ row, disposition }) =>
    disposition.status === 'import' &&
    !((row.kind === 'lain_lain' || isOpsHarianVirtualAccount(row)) && row.manualDecision === 'pending')
  )
  const excludedAmount = excludedChecks.reduce((total, { row }) => total + (row.amount ?? 0), 0)
  const importableAmount = importableChecks.reduce((total, { row }) => total + (row.amount ?? 0), 0)
  const sourceIdentityMismatch = Boolean(draftReady) && (
    !activeKitchen ||
    normalizeMakerText(activeKitchen.name) !== normalizeMakerText(sourceKitchenName) ||
    transactionDate !== sourceDate
  )
  const duplicateCount = checks.filter(({ row, disposition }) =>
    disposition.status === 'import' && Boolean(duplicateRows[row.id])
  ).length
  const blockingCount = checks.filter(({ row, validation, flowInfo, disposition }) =>
    validation.errors.length > 0 ||
    ((row.kind === 'lain_lain' || isOpsHarianVirtualAccount(row)) && row.manualDecision === 'pending') ||
    (row.kind === 'lain_lain' && row.manualDecision === 'allow' && !row.verified) ||
    (disposition.status === 'import' && ((validation.confirmations.length > 0 && !row.verified) || !flowInfo.flow_type || !flowInfo.category))
  ).length + (sourceIdentityMismatch ? 1 : 0) + duplicateCount
  const canSave = draftReady && !loadingRefs && !refsError && Boolean(activeKitchen) &&
    Boolean(transactionDate) && rows.length > 0 && blockingCount === 0 &&
    !sourceIdentityMismatch && !checkingDuplicates && !duplicateBatch && !duplicateBatchMessage &&
    !duplicateCheckError && !saving

  function handleSave() {
    if (!canSave || !activeKitchen) return
    setSaveError('')
    setConfirmOpen(true)
  }

  async function confirmSave() {
    if (!canSave || !activeKitchen) return
    setSaving(true)
    try {
      const digest = await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode(sourceText.replace(/\r\n?/g, '\n').trim())
      )
      const contentHash = Array.from(new Uint8Array(digest))
        .map((byte) => byte.toString(16).padStart(2, '0'))
        .join('')

      const payload: ImportRowPayload[] = checks.map(({ row, validation, flowInfo, disposition }) => {
        if (validation.errors.length) {
          throw new Error('Perbaiki nominal sumber atau identitas dapur pada baris ' + row.lineNumber + ' sebelum menyimpan.')
        }
        if (disposition.status === 'import' && (!flowInfo.flow_type || !flowInfo.category)) {
          throw new Error('Klasifikasi pada baris ' + row.lineNumber + ' belum ditentukan.')
        }
        if (disposition.status === 'import' && validation.confirmations.length && !row.verified) {
          throw new Error('Periksa dan centang verifikasi pada baris ' + row.lineNumber + ' sebelum menyimpan.')
        }
        const flow = flowInfo.flow_type
        const isIncome = flow === 'income'
        const isGas = flow === 'neutral'
        const isOperational = flow === 'operational_disbursement'
        const isOpsDisbursement = flow === 'ops_disbursement'
        return {
          transaction_date: transactionDate,
          kitchen_id: activeKitchen.id,
          line_number: row.lineNumber,
          maker_kind: row.kind,
          disposition: disposition.status,
          excluded_reason: disposition.reason,
          amount: row.amount as number,
          note: isIncome || isGas || isOpsDisbursement ? (row.details.trim() || null) : null,
          // Retain intended classification in the audit row when excluded; the SQL
          // function verifies the exclusion against Data Rekening before allowing audit-only save.
          flow_type: flow,
          category: flowInfo.category,
          operational_type: !isOperational ? null : flowInfo.operational_type,
          account_id: disposition.status === 'excluded' || (!isIncome && !isGas) ? null : isGas ? (validation.account?.id ?? null) : row.accountId,
          supplier_id: null,
          destination_label: disposition.status === 'excluded' || !isOpsDisbursement
            ? null
            : isOpsHarianVirtualAccount(row)
              ? 'OPS ' + activeKitchen.name
              : validation.operationalRule?.target_role === 'aslap'
              ? 'Aslap ' + activeKitchen.name
              : validation.operationalRule?.target_role === 'akuntan'
                ? 'Akuntan ' + activeKitchen.name
                : validation.operationalRule?.target_role === 'pic_yayasan'
                  ? 'PIC Yayasan ' + activeKitchen.name
                  : validation.operationalRule?.target_role === 'supplier'
                    ? 'Pihak Luar ' + activeKitchen.name
                    : validation.operationalRule?.target_role === 'other'
                      ? 'OPS ' + activeKitchen.name
                      : 'Akuntan ' + activeKitchen.name,
          maker_source_line: row.rawLine,
          maker_source_category: row.sourceCategory || 'Lain-lain',
          maker_recipient_name: row.recipientName.trim() || null,
          maker_bank: normalizeMakerBank(row.bank) || null,
          maker_account_number: normalizeMakerAccountNumber(row.accountNumber) || null,
          maker_details: row.details.trim() || null,
          maker_manual_verified: row.verified
        }
      })

      const normalizedSourceText = sourceText.replace(/\r\n?/g, '\n').trim()
      const { data, error } = await supabase.rpc('import_maker_transactions', {
        p_content_hash: contentHash,
        p_kitchen_id: activeKitchen.id,
        p_transaction_date: transactionDate,
        p_source_text: normalizedSourceText,
        p_rows: payload
      })

      if (error) throw error
      const result = data as { duplicate?: boolean; inserted_count?: number; excluded_count?: number; total_amount?: number; excluded_total_amount?: number; batch_id?: string }
      if (result?.duplicate) {
        setSaveError('Batch ini sudah pernah diinput ke database. Tidak ada transaksi baru yang ditambahkan.')
      } else {
        // Close the confirmation dialog only after the database RPC succeeded.
        // The success toast is then shown on the underlying page.
        setConfirmOpen(false)
        toastSuccess(
          'Batch berhasil diimpor',
          (result?.inserted_count ?? importableChecks.length) +
          ' transaksi masuk database program (Rp ' + formatAmount(result?.total_amount ?? importableAmount) + '); ' +
          (result?.excluded_count ?? excludedChecks.length) + ' baris dikecualikan (Rp ' +
          formatAmount(result?.excluded_total_amount ?? excludedAmount) + ').'
        )

        // Return the import page to its initial blank state after the successful save.
        setSourceText('')
        setDraftReady(false)
        setKitchenId('')
        setTransactionDate('')
        setSourceKitchenName('')
        setSourceDate('')
        setRows([])
        setParseError('')
        setSaveError('')
        setCheckingDuplicates(false)
        setDuplicateRows({})
        setDuplicateBatch(false)
        setDuplicateBatchMessage('')
        setDuplicateCheckError('')
        await refreshAuditBatches()
        setSelectedAuditBatchId('')
        setAuditRows([])
        window.scrollTo({ top: 0, behavior: 'smooth' })
      }
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Impor gagal. Tidak ada transaksi yang disimpan.')
    } finally {
      setSaving(false)
    }
  }

  const availableKitchens = useMemo(
    () => refs.kitchens.slice().sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [refs.kitchens]
  )

  return (
    <section className="maker-import-page app-page--small">
      <div className="maker-import-hero">
        <div className="maker-import-hero-icon"><ClipboardPaste aria-hidden="true" /></div>
        <div>
          <span className="maker-import-eyebrow">Encoder → decoder</span>
          <h2>Import dari Maker-Pencairan</h2>
        </div>
      </div>

      {refsError ? <div className="maker-import-message is-error"><AlertTriangle /> {refsError}</div> : null}
      {duplicateBatchMessage ? <div className="maker-import-message is-error"><ShieldAlert /> {duplicateBatchMessage}</div> : null}
      {duplicateCheckError ? <div className="maker-import-message is-error"><ShieldAlert /> Pemeriksaan duplikat gagal: {duplicateCheckError}</div> : null}
      {loadingRefs ? (
        <section className="maker-import-panel maker-import-reference-skeleton" role="status" aria-label="Memuat referensi rekening dan dapur" aria-busy="true">
          <Skeleton className="maker-import-skeleton-heading" />
          <div className="maker-import-skeleton-fields">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} />)}</div>
          <Skeleton className="maker-import-skeleton-note" />
        </section>
      ) : null}

      <section className="maker-import-panel maker-import-source-panel">
        <div className="maker-import-panel-head">
          <div>
            <span>Langkah 1</span>
            <h3>Input data</h3>
          </div>
          <button
            type="button"
            className="maker-import-secondary"
            onClick={() => {
              setSourceText('')
              setRows([])
              setDraftReady(false)
              setParseError('')
              setSaveError('')
              setDuplicateRows({})
              setDuplicateBatchMessage('')
              setDuplicateCheckError('')
              setDuplicateBatch(false)
              setCheckingDuplicates(false)
            }}
            disabled={!sourceText && rows.length === 0}
          >
            <RotateCcw aria-hidden="true" /> Reset
          </button>
        </div>
        <textarea
          className="maker-import-source"
          value={sourceText}
          onChange={(event) => {
            setSourceText(event.target.value)
            setDraftReady(false)
            setSaveError('')
            setDuplicateRows({})
            setDuplicateBatchMessage('')
            setDuplicateCheckError('')
            setDuplicateBatch(false)
            setCheckingDuplicates(false)
          }}
          placeholder="Tempel data"
          spellCheck={false}
          disabled={loadingRefs || saving}
        />
        <div className="maker-import-source-footer">
          <button
            type="button"
            className="maker-import-primary"
            onClick={handleParse}
            disabled={loadingRefs || Boolean(refsError) || !sourceText.trim() || saving}
          >
            <FileCheck2 aria-hidden="true" /> Decode
          </button>
        </div>
        {parseError ? <div className="maker-import-message is-warning"><AlertTriangle /> {parseError}</div> : null}
      </section>

      {draftReady ? (
        <>
          <section className="maker-import-panel">
            <div className="maker-import-panel-head">
              <div>
                <span>Langkah 2</span>
                <h3>Identitas batch</h3>
              </div>
              <span className="maker-import-chip"><Database aria-hidden="true" /> Draft saja — belum tersimpan</span>
            </div>
            <div className="maker-import-batch-grid">
              <label>
                <span>Dapur</span>
                <CustomSelect aria-label="Dapur sumber" value={kitchenId} onChange={(event) => handleKitchenChange(event.target.value)} disabled={saving || (activeKitchen !== undefined && normalizeMakerText(activeKitchen.name) === normalizeMakerText(sourceKitchenName))}>
                  <option value="">Pilih dapur sesuai database</option>
                  {availableKitchens.map((kitchen) => (
                    <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>
                  ))}
                </CustomSelect>
              </label>
              <label>
                <span>Tanggal transaksi</span>
                <input type="date" value={transactionDate} readOnly disabled={saving} />
              </label>
            </div>
            {sourceIdentityMismatch ? <div className="maker-import-message is-error"><AlertTriangle aria-hidden="true" /> Header sumber ({sourceKitchenName}, {sourceDate}) tidak sama dengan dapur/tanggal terpilih. Batch tidak dapat disimpan; reset dan tempel output yang benar.</div> : null}
            <div className="maker-import-summary">
              <div><small>Total pencairan</small><strong>{rows.length}</strong></div>
              <div><small>Pencairan masuk</small><strong>{importableChecks.length}</strong><small>Rp {formatAmount(importableAmount)}</small></div>
              <div className={excludedChecks.length > 0 ? 'is-attention' : 'is-ready'}><small>Dikecualikan</small><strong>{excludedChecks.length}</strong><small>Rp {formatAmount(excludedAmount)}</small></div>
              <div className={pendingManualChecks.length > 0 ? 'is-attention' : 'is-ready'}><small>Perlu keputusan</small><strong>{pendingManualChecks.length}</strong><small>Lain-Lain / VA</small></div>
              <div className={blockingCount > 0 ? 'is-attention' : 'is-ready'}><small>Status validasi</small><strong>{blockingCount > 0 ? blockingCount + ' perlu koreksi' : 'Siap disimpan'}</strong></div>
            </div>
          </section>

          <section className="maker-import-panel">
            <div className="maker-import-panel-head">
              <div>
                <span>Langkah 3</span>
                <h3>Verifikasi tiap transaksi</h3>
              </div>
            </div>
            <div className="maker-import-row-list">
              {checks.map(({ row, validation, flowInfo, disposition }, transactionIndex) => {
                const flow = getRowFlow(row)
                // Card identity follows the Dashboard payout-status dot palette.
                // GAS is a category on a Neutral account flow, so it uses Neutral styling.
                const flowBorderClass =
                  flow === 'income' ? ' is-flow-rab' :
                  flow === 'ops_real' ? ' is-flow-real-ops' :
                  flow === 'ops_disbursement' ? ' is-flow-pencairan-ops' :
                  flow === 'operational_disbursement' ? ' is-flow-operational-expense' :
                  ' is-flow-neutral'
                const accountFlow = getExpectedAccountFlow(row)
                const rowAccounts = accountFlow
                  ? refs.accounts.filter((account) =>
                      refs.accountRules.some((rule) =>
                        rule.kitchen_id === kitchenId &&
                        rule.account_id === account.id &&
                        (rule.flow_type === accountFlow ||
                          (flow === 'neutral_lain_lain' && rule.flow_type === 'income'))
                      ) &&
                      (flow !== 'neutral_lain_lain' || isKoperasiArutalaBniAccount(account))
                    )
                  : []
                const ruleType = getOperationalRuleType(row)
                const rowOperationalRules = row.kind === 'lain_lain'
                  ? refs.operationalRules.filter((rule) =>
                      rule.kitchen_id === kitchenId &&
                      rule.rule_type === 'ops_harian' &&
                      rule.mapping_status === 'active' &&
                      (rule.target_role === 'akuntan' || rule.target_role === 'aslap')
                    )
                  : ruleType
                    ? refs.operationalRules.filter((rule) =>
                        rule.kitchen_id === kitchenId && rule.rule_type === ruleType
                      )
                    : []
                const expectedAccount = row.accountId
                  ? refs.accounts.find((account) => account.id === row.accountId)
                  : undefined
                const expectedOperational = row.operationalRuleId
                  ? refs.operationalRules.find((rule) => rule.id === row.operationalRuleId)
                  : undefined
                const hasNameMismatch = flow === 'income' || flow === 'gas' || flow === 'neutral_lain_lain'
                  ? Boolean(expectedAccount && !accountNameMatchesRecipient(expectedAccount, row.recipientName))
                  : Boolean(expectedOperational && normalizeMakerText(expectedOperational.owner_name) !== normalizeMakerText(row.recipientName))
                const isVirtualAccount = isOpsHarianVirtualAccount(row)
                const needsManualDecision = row.kind === 'lain_lain' || isVirtualAccount
                const manualRequired = row.kind === 'lain_lain' || hasNameMismatch || validation.confirmations.length > 0
                const manualDecisionPending = needsManualDecision && row.manualDecision === 'pending'
                const rowBlocked = disposition.status === 'excluded'
                const isOpsHarianAudit = row.kind === 'ops_harian' && rowBlocked
                const rowLocked = rowBlocked && (row.kind !== 'lain_lain' || row.manualDecision === 'block')
                const rowInvalid = !rowBlocked && (manualDecisionPending ||
                  (row.kind === 'lain_lain' && row.manualDecision === 'allow' && !row.verified) ||
                  validation.errors.length > 0 ||
                  (validation.confirmations.length > 0 && !row.verified) ||
                  !flowInfo.flow_type || !flowInfo.category)
                const title = row.kind === 'security_salary' ? 'Gaji Relawan' : row.sourceCategory === 'Lain-lain' ? 'Lain-lain • keputusan Admin' : row.sourceCategory

                return (
                  <article className={'maker-import-row' + flowBorderClass + (rowBlocked ? ' is-blocked' : rowInvalid ? ' is-invalid' : ' is-valid')} key={row.id}>
                    <div className="maker-import-row-head">
                      <div>
                        <span className="maker-import-row-number">{transactionIndex + 1}</span>
                        <h4>{title}</h4>
                      </div>
                      <span className={'maker-import-row-status' + (rowBlocked ? ' is-blocked' : rowInvalid ? ' is-invalid' : ' is-valid')}>
                        {manualDecisionPending ? <><AlertTriangle aria-hidden="true" /> Perlu keputusan</> : isOpsHarianAudit ? <><ShieldAlert aria-hidden="true" /> Audit saja</> : rowBlocked ? <><ShieldAlert aria-hidden="true" /> Tidak Valid</> : rowInvalid ? <><AlertTriangle aria-hidden="true" /> Perlu koreksi</> : <><CheckCircle2 aria-hidden="true" /> Valid</>}
                      </span>
                    </div>
                    {needsManualDecision ? (
                      <div className={'maker-import-manual-decision' + (manualDecisionPending ? ' is-pending' : row.manualDecision === 'block' ? ' is-blocked' : ' is-allowed')}>
                        <div className="maker-import-manual-decision-actions">
                          <button type="button" className={'maker-import-decision-button is-allow' + (row.manualDecision === 'allow' ? ' is-selected' : '')}
                            aria-pressed={row.manualDecision === 'allow'} onClick={() => decideManualRow(row, 'allow')} disabled={saving}>
                            <CheckCircle2 aria-hidden="true" /> {isVirtualAccount ? 'Allow — masuk OPS - Pencairan' : 'Allow — boleh masuk program'}
                          </button>
                          <button type="button" className={'maker-import-decision-button is-block' + (row.manualDecision === 'block' ? ' is-selected' : '')}
                            aria-pressed={row.manualDecision === 'block'} onClick={() => decideManualRow(row, 'block')} disabled={saving}>
                            <ShieldAlert aria-hidden="true" /> {isVirtualAccount ? 'Audit — simpan saja' : 'Block — audit saja'}
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="maker-import-readonly-kind">
                      <span>Jenis transaksi: <strong>{flow === 'ops_real' ? 'OPS - Real' : flow === 'neutral_ops_harian' || (flow === 'neutral_lain_lain' && normalizeMakerText(row.recipientName) === 'koperasi arutala' && normalizeMakerBank(row.bank) === 'BNI' && normalizeMakerAccountNumber(row.accountNumber) === '1985322260') ? 'OPS HARIAN - Netral' : row.kind === 'lain_lain' ? (flow === 'neutral_lain_lain' ? 'Lain-lain - Netral' : 'OPS - Pencairan') : row.kind === 'combined_payroll' ? 'Payroll gabungan' : flow === 'income' ? 'RAB - Pencairan' : flow === 'gas' ? 'GAS' : flow === 'ops_disbursement' ? 'OPS - Pencairan' : 'Pencairan Operasional — ' + operationalTypeLabel(row.operationalType || defaultOperationalType(row.kind))}</strong></span>
                      {flow === 'income' || flow === 'neutral_lain_lain' || flow === 'neutral_ops_harian' ? (
                        <label className="maker-import-account-select">
                          <CustomSelect aria-label="Rekening mapping" value={row.accountId} onChange={(event) => chooseAccount(row, event.target.value)} disabled={saving || rowLocked || !kitchenId}>
                            <option value="">Pilih rekening yang dimapping</option>
                            {rowAccounts.map((account) => <option key={account.id} value={account.id}>{getAccountOptionLabel(account)}</option>)}
                          </CustomSelect>
                        </label>
                      ) : null}
                      {flow === 'operational_disbursement' && !usesAutomaticRecipientMapping(row) ? (
                        <label className="maker-import-account-select">
                          <CustomSelect aria-label="Aturan operasional" value={row.operationalRuleId} onChange={(event) => chooseOperationalRule(row, event.target.value)} disabled={saving || rowLocked || !kitchenId || rowOperationalRules.length === 0 || disposition.status === 'excluded'}>
                            <option value="">Pilih mapping untuk dapur ini</option>
                            {rowOperationalRules.map((rule) => <option key={rule.id} value={rule.id}>{rule.owner_name} — {rule.bank} / {rule.account_number}</option>)}
                          </CustomSelect>
                        </label>
                      ) : null}
                    </div>

                    {row.kind === 'lain_lain' && row.manualDecision === 'allow' ? (
                      <div className="maker-import-readonly-kind">
                        Tujuan terdeteksi: <strong>{
                          flow === 'neutral_lain_lain'
                            ? 'Koperasi Arutala — BNI'
                            : validation.operationalRule &&
                                (validation.operationalRule.target_role === 'akuntan' ||
                                  validation.operationalRule.target_role === 'aslap')
                              ? operationalTargetRoleLabel(validation.operationalRule.target_role) +
                                ' — ' + validation.operationalRule.owner_name +
                                ' — ' + validation.operationalRule.bank +
                                ' / ' + validation.operationalRule.account_number
                              : 'Tidak cocok dengan tujuan yang diizinkan'
                        }</strong>
                      </div>
                    ) : null}

                    <div className="maker-import-fields">
                        {flow !== 'ops_real' ? <>
                        {!isVirtualAccount ? (
                          <label>
                            <span>Nama penerima - rekening</span>
                            <input value={row.recipientName} onChange={(event) => updateRow(row.id, { recipientName: event.target.value, accountId: '', operationalRuleId: '', verified: false })} title="Draft dapat dikoreksi. Teks sumber asli tetap tersimpan untuk audit; identitas rekening harus cocok dengan mapping database." disabled={saving || rowLocked} />
                          </label>
                        ) : null}
                        <label>
                          <span>Bank</span>
                          <input value={row.bank} onChange={(event) => updateRow(row.id, { bank: event.target.value, accountId: '', operationalRuleId: '', verified: false })} title="Bank pada draft dapat dikoreksi, tetapi harus cocok dengan mapping database." disabled={saving || rowLocked || isVirtualAccount} />
                        </label>
                        <label>
                          <span>Nomor rekening</span>
                          <input value={row.accountNumber} onChange={(event) => updateRow(row.id, { accountNumber: event.target.value, accountId: '', operationalRuleId: '', verified: false })} title="Nomor rekening pada draft dapat dikoreksi, tetapi harus cocok dengan mapping database." disabled={saving || rowLocked || isVirtualAccount} />
                        </label>
                        </> : null}
                        <label>
                          <span>Nominal (Rp)</span>
                          <input inputMode="numeric" value={formatAmount(row.amount)} onChange={(event) => {
                            const digits = event.target.value.replace(/[^0-9]/g, '')
                            const amount = digits ? Number(digits) : null
                            updateRow(row.id, { amount: amount !== null && Number.isSafeInteger(amount) ? amount : null, verified: false })
                          }} title="Nominal draft dapat dikoreksi. Nominal sumber asli tetap tersimpan untuk audit." disabled={saving || rowLocked} />
                        </label>
                        {flow !== 'ops_real' ? <label className="maker-import-detail-field">
                          <span>Detail - produk - periode - keperluan</span>
                          <input value={row.details} onChange={(event) => updateRow(row.id, { details: event.target.value, verified: false })} title="Detail draft dapat dikoreksi; baris sumber asli tetap disimpan untuk audit." disabled={saving || rowLocked} />
                        </label> : null}
                    </div>

                    {((row.kind !== 'lain_lain' || row.manualDecision === 'allow') && (validation.errors.length > 0 || validation.confirmations.length > 0)) || (duplicateRows[row.id] && disposition.status === 'import') ? (
                      <div className="maker-import-row-issues">
                        {(row.kind !== 'lain_lain' || row.manualDecision === 'allow') ? validation.errors.map((issue) => <p key={issue}><AlertTriangle aria-hidden="true" /> {issue}</p>) : null}
                        {(row.kind !== 'lain_lain' || row.manualDecision === 'allow') ? validation.confirmations.map((issue) => <p key={issue} className="is-confirm"><AlertTriangle aria-hidden="true" /> {issue}</p>) : null}
                        {duplicateRows[row.id] && disposition.status === 'import' ? <p><ShieldAlert aria-hidden="true" /> Duplikat: {duplicateRows[row.id]}</p> : null}
                      </div>
                    ) : null}

                    {manualRequired && !rowBlocked ? (
                      <label className="maker-import-verify">
                        <input
                          type="checkbox"
                          checked={row.verified}
                          onChange={(event) => updateRow(row.id, { verified: event.target.checked })}
                          disabled={saving}
                        />
                        <span>Sudah diperiksa dan diperbolehkan.</span>
                      </label>
                    ) : null}
                  </article>
                )
              })}
            </div>
            {saveError ? <div className="maker-import-message is-error"><AlertTriangle /> {saveError}</div> : null}
            <div className="maker-import-save-footer">
              <div>
                <strong>{importableChecks.length} baris masuk program</strong>
                <span>Rp {formatAmount(importableAmount)} masuk · {excludedChecks.length} dikecualikan · Rp {formatAmount(totalAmount)} total sumber</span>
              </div>
              <button type="button" className="maker-import-primary" onClick={handleSave} disabled={!canSave}>
                {checkingDuplicates ? <><LoaderCircle className="is-spinning" /> Memeriksa duplikat…</> : <><FileCheck2 aria-hidden="true" /> Lanjut ke konfirmasi</>}
              </button>
            </div>
          </section>
        </>
      ) : null}
      <section className="maker-import-panel maker-import-audit-panel">
        <div className="maker-import-panel-head">
          <div>
            <span>Arsip hasil impor</span>
            <h3>Riwayat Audit Maker</h3>
            <p>Pilih dapur dan tanggal transaksi untuk melihat baris yang dikecualikan. Revisi nominal hanya mengubah catatan Audit, bukan transaksi SIM-SPPG.</p>
          </div>
          <button type="button" className="maker-import-secondary" onClick={() => void refreshAuditBatches()} disabled={auditBatchesLoading || !auditKitchenId || !auditTransactionDate} aria-label="Muat ulang riwayat Audit" title="Muat ulang">
            <RefreshCw aria-hidden="true" className={auditBatchesLoading ? 'is-spinning' : ''} />
          </button>
        </div>

        <div className="maker-import-audit-filters">
          <label>
            <span>Dapur</span>
            <CustomSelect aria-label="Dapur audit" value={auditKitchenId} onChange={(event) => setAuditKitchenId(event.target.value)}>
              <option value="">Pilih dapur</option>
              {refs.kitchens.map((kitchen) => <option key={kitchen.id} value={kitchen.id}>{kitchen.name}</option>)}
            </CustomSelect>
          </label>
          <label>
            <span>Tanggal transaksi</span>
            <input
              type="date"
              value={auditTransactionDate}
              onChange={(event) => setAuditTransactionDate(event.target.value)}
              onClick={(event) => {
                const dateInput = event.currentTarget
                if (typeof dateInput.showPicker === 'function') {
                  try {
                    dateInput.showPicker()
                  } catch {
                    dateInput.focus()
                  }
                }
              }}
              aria-label="Tanggal transaksi riwayat Audit"
            />
          </label>
        </div>
        {auditError ? <div className="maker-import-message is-error"><AlertTriangle aria-hidden="true" /> {auditError}</div> : null}
        {!auditKitchenId || !auditTransactionDate ? (
          <div className="maker-import-audit-empty">Pilih dapur dan tanggal transaksi untuk memuat riwayat Audit.</div>
        ) : auditBatchesLoading ? (
          <div className="maker-import-loading"><LoaderCircle className="is-spinning" aria-hidden="true" /> Memuat riwayat batch Audit…</div>
        ) : auditBatches.length === 0 ? (
          <div className="maker-import-audit-empty">Tidak ada riwayat Audit untuk dapur dan tanggal tersebut.</div>
        ) : (
          <div className="maker-import-audit-batches">
            {auditBatches.map((batch) => {
              const kitchenName = refs.kitchens.find((kitchen) => kitchen.id === batch.kitchen_id)?.name ?? 'Dapur nonaktif'
              const selected = selectedAuditBatchId === batch.id
              return (
                <button
                  type="button"
                  key={batch.id}
                  className={'maker-import-audit-batch' + (selected ? ' is-selected' : '')}
                  onClick={() => void openAuditBatch(batch.id)}
                  aria-pressed={selected}
                >
                  <span className="maker-import-audit-batch-main">
                    <strong>{kitchenName}</strong>
                    <small>{auditDateLabel(batch.transaction_date)} · Diimpor {new Date(batch.created_at).toLocaleString('id-ID')}</small>
                  </span>
                  <span className="maker-import-audit-batch-count">
                    <strong>{batch.excluded_count}</strong>
                    <small>Audit</small>
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {auditBatchesHasMore ? (
          <div className="maker-import-audit-load-more">
            <button type="button" className="maker-import-secondary" onClick={() => void loadMoreAuditBatches()} disabled={auditBatchesLoadingMore}>
              {auditBatchesLoadingMore ? <><LoaderCircle className="is-spinning" /> Memuat…</> : 'Muat batch sebelumnya'}
            </button>
          </div>
        ) : null}

        {selectedAuditBatchId ? (
          <div className="maker-import-audit-detail">
            <div className="maker-import-audit-detail-head">
              <h4>Detail baris Audit</h4>
              <span>{auditRows.length} catatan</span>
            </div>
            {auditRowsLoading ? (
              <div className="maker-import-loading"><LoaderCircle className="is-spinning" aria-hidden="true" /> Memuat detail Audit…</div>
            ) : auditRows.length === 0 ? (
              <div className="maker-import-audit-empty">Tidak ada baris Audit pada batch ini.</div>
            ) : (
              <div className="maker-import-audit-rows">
                {auditRows.map((row) => {
                  const originalAmount = Number(row.amount ?? 0)
                  const currentAmount = Number(row.revised_amount ?? row.amount ?? 0)
                  const hasRevision = row.revised_amount !== null && row.revised_amount !== undefined
                  const isEditing = editingAuditRowId === row.id
                  const showingHistory = auditHistoryRowId === row.id
                  return (
                    <article className="maker-import-audit-row" key={row.id}>
                      <div className="maker-import-audit-row-head">
                        <div>
                          
                          <h5>{row.source_category || row.maker_kind}</h5>
                        </div>
                      </div>
                      <pre className="maker-import-audit-source">{row.raw_line}</pre>
                      <div className="maker-import-audit-facts">
                        <div><small>Penerima</small><strong>{row.recipient_name || '—'}</strong></div>
                        <div><small>Bank / rekening</small><strong>{[row.bank, row.account_number].filter(Boolean).join(' / ') || '—'}</strong></div>
                        <div><small>Keterangan Maker</small><strong>{row.details || '—'}</strong></div>
                        <div><small>Alasan Audit</small><strong>{row.exclusion_reason && !row.exclusion_reason.startsWith('Mapping Data Rekening ditandai Dikecualikan') ? row.exclusion_reason : '—'}</strong></div>
                      </div>
                      <div className="maker-import-audit-amounts">
                        <div><small>{hasRevision ? 'Nominal Sebelumnya' : 'Nominal Asli Maker'}</small><strong>Rp {formatAmount(originalAmount)}</strong></div>
                        <div className={hasRevision ? 'has-revision' : ''}>
                          <small>Nominal Terbaru</small>
                          <strong>Rp {formatAmount(currentAmount)}</strong>
                        </div>
                        {hasRevision && row.revised_at ? <small className="maker-import-audit-revised-at">Direvisi {new Date(row.revised_at).toLocaleString('id-ID')}</small> : null}
                      </div>

                      {isEditing ? (
                        <div className="maker-import-audit-editor">
                          <label>
                            <span>Nominal revisi (Rp)</span>
                            <input
                              inputMode="numeric"
                              value={auditAmountDraft}
                              onChange={(event) => setAuditAmountDraft(event.target.value.replace(/[^0-9]/g, ''))}
                              disabled={auditSaving}
                              autoFocus
                            />
                          </label>
                          <label>
                            <span>Catatan revisi</span>
                            <textarea
                              value={auditRevisionNote}
                              onChange={(event) => setAuditRevisionNote(event.target.value)}
                              placeholder="Alasan perubahan nominal wajib diisi…"
                              maxLength={500}
                              rows={2}
                              disabled={auditSaving}
                            />
                          </label>
                          <div className="maker-import-audit-editor-actions">
                            <button type="button" className="maker-import-primary" onClick={() => void saveAuditRevision(row.id)} disabled={auditSaving}>
                              {auditSaving ? <><LoaderCircle className="is-spinning" /> Menyimpan…</> : <><Save aria-hidden="true" /> Simpan revisi</>}
                            </button>
                            <button type="button" className="maker-import-secondary" onClick={() => setEditingAuditRowId('')} disabled={auditSaving}>
                              <X aria-hidden="true" /> Batal
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="maker-import-audit-actions">
                          <button type="button" className="maker-import-secondary maker-import-audit-icon-button" onClick={() => startAuditRevision(row)} aria-label="Revisi nominal" title="Revisi nominal">
                            <Pencil aria-hidden="true" />
                          </button>
                          <button type="button" className="maker-import-secondary maker-import-audit-icon-button" onClick={() => void openAuditRevisionHistory(row.id)} aria-label={showingHistory ? 'Tutup riwayat revisi' : 'Riwayat revisi'} title={showingHistory ? 'Tutup riwayat revisi' : 'Riwayat revisi'}>
                            <History aria-hidden="true" />
                          </button>
                        </div>
                      )}

                      {showingHistory ? (
                        <div className="maker-import-audit-revisions">
                          <h6>Riwayat perubahan nominal</h6>
                          {auditHistoryLoading ? (
                            <div className="maker-import-loading"><LoaderCircle className="is-spinning" aria-hidden="true" /> Memuat riwayat revisi…</div>
                          ) : auditHistoryRows.length === 0 ? (
                            <p>Belum ada revisi nominal untuk baris ini.</p>
                          ) : auditHistoryRows.map((revision) => (
                            <div className="maker-import-audit-revision" key={revision.id}>
                              <div><strong>Rp {formatAmount(Number(revision.previous_amount))} → Rp {formatAmount(Number(revision.revised_amount))}</strong><small>{new Date(revision.created_at).toLocaleString('id-ID')} · {revision.actor_username} ({revision.actor_role})</small></div>
                              <p>{revision.revision_note}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </article>
                  )
                })}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <ImportConfirmationDialog
        open={confirmOpen}
        title="Simpan batch Maker?"
        description={'Periksa ringkasan batch ' + (activeKitchen?.name ?? sourceKitchenName) + ' tanggal ' + transactionDate + '. Hanya baris yang masuk program akan menjadi transaksi.'}
        details={[
          { label: 'Dapur', value: activeKitchen?.name ?? sourceKitchenName },
          { label: 'Tanggal', value: transactionDate },
          { label: 'Masuk database', value: importableChecks.length + ' baris · Rp ' + formatAmount(importableAmount) },
          { label: 'Dikecualikan', value: excludedChecks.length + ' baris · Rp ' + formatAmount(excludedAmount) }
        ]}
        warning="Periksa lagi tanggal, nominal, penerima, rekening, dan detail. Setelah disimpan, transaksi masuk ke database dan riwayat."
        confirmLabel="Simpan ke database"
        cancelLabel="Periksa draft lagi"
        busy={saving}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void confirmSave()}
      />
    </section>
  )
}

function operationalTypeLabel(value: MakerOperationalType): string {
  switch (value) {
    case 'relawan_salary': return 'Gaji Relawan'
    case 'pic_incentive': return 'Insentif PIC'
    case 'sppg_rent': return 'Insentif Fasilitas SPPG'
    case 'vehicle_rent': return 'Sewa Kendaraan'
    default: return 'Operasional'
  }
}
