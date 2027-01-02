import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import API_BASE_URL from '../config/api'
import { ThemeAppearanceCard } from '../theme.jsx'

export default function CEODashboard() {
  const [schoolList, setSchoolList] = useState([])
  const [logs, setLogs] = useState([])
  const [activePage, setActivePage] = useState('overview')
  const [toast, setToast] = useState('')
  const [extendModal, setExtendModal] = useState(null)
  const [extendDays, setExtendDays] = useState(30)
  const [extendPlan, setExtendPlan] = useState('standard')
  const [storageModal, setStorageModal] = useState(null)
  const [storageForm, setStorageForm] = useState({ includedMb: 350, addonMb: 0 })
  const [storageLive, setStorageLive] = useState(null)
  const [storageBusy, setStorageBusy] = useState(false)
  const [moduleVisList, setModuleVisList] = useState([])
  const [moduleVisBusy, setModuleVisBusy] = useState(false)
  const [moduleVisMsg, setModuleVisMsg] = useState('')
  const [storageMsg, setStorageMsg] = useState('')
  const [aiQuotaModal, setAiQuotaModal] = useState(null)
  const [aiQuotaForm, setAiQuotaForm] = useState({ dailyInsightsQuota: '', dailyAskQuota: '', dailySearchQuota: '' })
  const [aiQuotaBusy, setAiQuotaBusy] = useState(false)
  const [aiQuotaMsg, setAiQuotaMsg] = useState('')
  const [platformStorage, setPlatformStorage] = useState(null)
  const [bulkIncludedMb, setBulkIncludedMb] = useState(350)
  const [bulkResetAddon, setBulkResetAddon] = useState(false)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkMsg, setBulkMsg] = useState('')
  const [loading, setLoading] = useState(true)

  // CEO password change
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  const [ceoEmail, setCeoEmail] = useState('')
  const [newCeoEmail, setNewCeoEmail] = useState('')
  const [emailPassword, setEmailPassword] = useState('')
  const [showEmailPassword, setShowEmailPassword] = useState(false)
  const [emailSaving, setEmailSaving] = useState(false)
  const [emailError, setEmailError] = useState('')

  const [payments, setPayments] = useState([])
  const [paymentMethods, setPaymentMethods] = useState([])
  const [paymentsLoading, setPaymentsLoading] = useState(false)
  const [proofPreview, setProofPreview] = useState(null)
  const [siteContentForm, setSiteContentForm] = useState(null)
  const [siteContentLoading, setSiteContentLoading] = useState(false)
  const [siteContentSaving, setSiteContentSaving] = useState(false)
  const [siteContentMsg, setSiteContentMsg] = useState('')
  const [deletionRequests, setDeletionRequests] = useState([])
  const [deletionReqLoading, setDeletionReqLoading] = useState(false)
  const [methodForm, setMethodForm] = useState({
    type: 'jazzcash', label: '', accountDetail: '', accountTitle: '', instructions: '', isActive: true
  })
  const [editingMethodId, setEditingMethodId] = useState(null)
  const [methodSaving, setMethodSaving] = useState(false)
  const [methodError, setMethodError] = useState('')

  // Pricing
  const [pricing, setPricing] = useState({
    freeTrial: 0, trialDays: 30, starter: 2999, standard: 5999, premium: 12999,
    studentLimitTrial: 100, teacherLimitTrial: 10, studentLimitStarter: 150, studentLimitStandard: 500, studentLimitPremium: 2000, teacherLimitStarter: 15, teacherLimitStandard: 40, teacherLimitPremium: 100,
    discountPercent: 0, discountPercentStarter: 0, discountPercentStandard: 15, discountPercentPremium: 25, promoLabel: '', yearlyMonthsFree: 2, promoOnStarter: false, promoOnStandard: true, promoOnPremium: true,
    featuresStarter: '', featuresStandard: '', featuresPremium: '', listPriceStarter: 0, listPriceStandard: 9400, listPricePremium: 18500,
  })
  const [pricingForm, setPricingForm] = useState({
    freeTrial: 0, trialDays: 30, starter: 2999, standard: 5999, premium: 12999,
    studentLimitTrial: 100, teacherLimitTrial: 10, studentLimitStarter: 150, studentLimitStandard: 500, studentLimitPremium: 2000, teacherLimitStarter: 15, teacherLimitStandard: 40, teacherLimitPremium: 100,
    discountPercent: 0, discountPercentStarter: 0, discountPercentStandard: 15, discountPercentPremium: 25, promoLabel: '', yearlyMonthsFree: 2, promoOnStarter: false, promoOnStandard: true, promoOnPremium: true,
    featuresStarter: '', featuresStandard: '', featuresPremium: '',
  })
  const [pricingSaving, setPricingSaving] = useState(false)
  const [pricingError, setPricingError] = useState('')
  const [aiConfig, setAiConfig] = useState(null)
  const [aiForm, setAiForm] = useState(null)
  const [planAccessForm, setPlanAccessForm] = useState(null)
  const [planAccessSaving, setPlanAccessSaving] = useState(false)
  const [planAccessMsg, setPlanAccessMsg] = useState('')
  const [newCustomModule, setNewCustomModule] = useState({ key: '', label: '', path: '' })
  const [aiSaving, setAiSaving] = useState(false)
  const [aiClearOverridesBusy, setAiClearOverridesBusy] = useState(false)
  const [aiError, setAiError] = useState('')
  const [aiGatewayOk, setAiGatewayOk] = useState(false)
  const [newModelId, setNewModelId] = useState('')
  const [newModelLabel, setNewModelLabel] = useState('')
  const [newModelRole, setNewModelRole] = useState('general')

  // Notifications
  const [notifications, setNotifications] = useState([])
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifCounts, setNotifCounts] = useState({ pendingPayments: 0, total: 0 })

  // Dashboard filters
  const [schoolSearch, setSchoolSearch] = useState('')
  const [schoolPlanFilter, setSchoolPlanFilter] = useState('all')
  const [schoolStatusFilter, setSchoolStatusFilter] = useState('all')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all')
  const [logSearch, setLogSearch] = useState('')

  const navigate = useNavigate()

  useEffect(() => {
    if (!localStorage.getItem('ceoAuthToken')) {
      navigate('/ceo/login')
      return
    }

    fetchSchools()
    fetchLogs()
    fetchCeoProfile()
    fetchNotifications()
    fetchPricing()
  }, [])

  useEffect(() => {
    if (activePage === 'payments') fetchPayments()
    if (activePage === 'methods') fetchPaymentMethods()
    if (activePage === 'pricing') fetchPricing()
    if (activePage === 'ai-control') fetchAiConfig()
    if (activePage === 'plan-access') fetchPlanAccess()
    if (activePage === 'storage') fetchPlatformStorage()
    if (activePage === 'modules') fetchPlatformModules()
    if (activePage === 'site-content') fetchSiteContent()
    if (activePage === 'deletion-requests') fetchDeletionRequests()
  }, [activePage])

  const fmtMb = (bytes) => {
    const mb = (Number(bytes) || 0) / (1024 * 1024)
    return mb < 10 ? mb.toFixed(2) : mb.toFixed(1)
  }


  const openAiQuotaModal = async (school) => {
    setAiQuotaModal(school)
    setAiQuotaMsg('')
    setAiQuotaForm({ dailyInsightsQuota: '', dailyAskQuota: '', dailySearchQuota: '' })
    try {
      const res = await axios.get(`${API_BASE_URL}/ceo/schools/${school._id}/ai-quota`)
      const ov = res.data.overrides || {}
      const eff = res.data.effective || {}
      setAiQuotaForm({
        dailyInsightsQuota: ov.dailyInsightsQuota != null ? String(ov.dailyInsightsQuota) : String(eff.dailyInsightsQuota ?? ''),
        dailyAskQuota: ov.dailyAskQuota != null ? String(ov.dailyAskQuota) : String(eff.dailyAskQuota ?? ''),
        dailySearchQuota: ov.dailySearchQuota != null ? String(ov.dailySearchQuota) : String(eff.dailySearchQuota ?? ''),
      })
      setAiQuotaMsg(`Plan: ${res.data.plan || '—'} — override only this school`)
    } catch (err) {
      setAiQuotaMsg(err.response?.data?.error || 'Could not load AI quotas')
    }
  }


  const clearOneSchoolAiOverride = async () => {
    if (!aiQuotaModal) return
    setAiQuotaBusy(true)
    try {
      await axios.patch(`${API_BASE_URL}/ceo/schools/${aiQuotaModal._id}/ai-quota`, {
        dailyInsightsQuota: null,
        dailyAskQuota: null,
        dailySearchQuota: null,
        dailyAiQuota: null,
      })
      showToast('Override cleared — school uses plan table')
      setAiQuotaMsg('Using plan defaults now')
      const res = await axios.get(`${API_BASE_URL}/ceo/schools/${aiQuotaModal._id}/ai-quota`)
      const eff = res.data.effective || {}
      setAiQuotaForm({
        dailyInsightsQuota: String(eff.dailyInsightsQuota ?? ''),
        dailyAskQuota: String(eff.dailyAskQuota ?? ''),
        dailySearchQuota: String(eff.dailySearchQuota ?? ''),
      })
    } catch (err) {
      setAiQuotaMsg(err.response?.data?.error || 'Clear failed')
    } finally {
      setAiQuotaBusy(false)
    }
  }
  const saveAiQuotaModal = async () => {
    if (!aiQuotaModal) return
    setAiQuotaBusy(true)
    try {
      const body = {
        dailyInsightsQuota: aiQuotaForm.dailyInsightsQuota === '' ? null : Number(aiQuotaForm.dailyInsightsQuota),
        dailyAskQuota: aiQuotaForm.dailyAskQuota === '' ? null : Number(aiQuotaForm.dailyAskQuota),
        dailySearchQuota: aiQuotaForm.dailySearchQuota === '' ? null : Number(aiQuotaForm.dailySearchQuota),
      }
      const res = await axios.patch(`${API_BASE_URL}/ceo/schools/${aiQuotaModal._id}/ai-quota`, body)
      showToast(res.data.message || 'School AI quotas saved')
      setAiQuotaMsg('Saved for this school only')
    } catch (err) {
      setAiQuotaMsg(err.response?.data?.error || 'Save failed')
    } finally {
      setAiQuotaBusy(false)
    }
  }

  const openStorageModal = async (school) => {
    setStorageModal(school)
    setStorageMsg('')
    setStorageLive(null)
    setStorageForm({
      includedMb: Math.round((Number(school.storageIncludedBytes) || 367001600) / (1024 * 1024)),
      addonMb: Math.round((Number(school.storageAddonBytes) || 0) / (1024 * 1024)),
    })
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/schools/${school._id}/storage`)
      setStorageLive(res.data)
      setStorageForm({
        includedMb: Math.round((Number(res.data.includedBytes) || 0) / (1024 * 1024)) || 350,
        addonMb: Math.round((Number(res.data.addonBytes) || 0) / (1024 * 1024)),
      })
    } catch (err) {
      setStorageMsg(err.response?.data?.error || 'Could not load live storage')
    }
  }

  const saveStorageQuota = async () => {
    if (!storageModal) return
    setStorageBusy(true)
    setStorageMsg('')
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/admin/schools/${storageModal._id}/storage-quota`,
        {
          includedMb: Number(storageForm.includedMb) || 0,
          addonMb: Number(storageForm.addonMb) || 0,
        }
      )
      setStorageLive({
        includedBytes: res.data.includedBytes,
        addonBytes: res.data.addonBytes,
        quotaBytes: res.data.quotaBytes,
        usedBytes: res.data.usedBytes,
        remainingBytes: res.data.remainingBytes,
      })
      setStorageMsg(res.data.message || 'Storage quota saved')
      showToast(`Storage updated for ${storageModal.schoolName}`)
      fetchSchools()
    } catch (err) {
      setStorageMsg(err.response?.data?.error || 'Save failed')
    } finally {
      setStorageBusy(false)
    }
  }

  const grantStorageAddon = async () => {
    if (!storageModal) return
    const mb = Number(window.prompt('Add-on MB to GRANT (adds on top of included, does not replace):', '100'))
    if (!Number.isFinite(mb) || mb <= 0) return
    setStorageBusy(true)
    setStorageMsg('')
    try {
      const res = await axios.post(
        `${API_BASE_URL}/admin/schools/${storageModal._id}/storage-addon`,
        { addonMb: mb }
      )
      setStorageLive({
        includedBytes: res.data.includedBytes,
        addonBytes: res.data.addonBytes,
        quotaBytes: res.data.quotaBytes,
        usedBytes: res.data.usedBytes,
        remainingBytes: res.data.remainingBytes,
      })
      setStorageForm((f) => ({
        ...f,
        addonMb: Math.round((Number(res.data.addonBytes) || 0) / (1024 * 1024)),
      }))
      setStorageMsg(res.data.message || 'Add-on granted')
      showToast(`+${mb} MB add-on for ${storageModal.schoolName}`)
      fetchSchools()
    } catch (err) {
      setStorageMsg(err.response?.data?.error || 'Grant failed')
    } finally {
      setStorageBusy(false)
    }
  }

  const fetchPlatformModules = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/ceo/platform-modules`)
      setModuleVisList(res.data.modules || [])
      setModuleVisMsg('')
    } catch (err) {
      setModuleVisMsg(err.response?.data?.error || 'Failed to load modules')
      setModuleVisList([])
    }
  }

  const togglePlatformModule = async (key, enabled) => {
    setModuleVisBusy(true)
    setModuleVisMsg('')
    try {
      const res = await axios.patch(`${API_BASE_URL}/ceo/platform-modules`, { visibility: { [key]: enabled } })
      setModuleVisList(res.data.modules || [])
      setModuleVisMsg(res.data.message || 'Saved')
      showToast(`${key} ${enabled ? 'ON' : 'OFF'}`)
    } catch (err) {
      setModuleVisMsg(err.response?.data?.error || 'Save failed')
    } finally {
      setModuleVisBusy(false)
    }
  }

  const fetchPlatformStorage = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/storage/overview`)
      setPlatformStorage(res.data)
      if (res.data?.defaultIncludedBytes != null) {
        setBulkIncludedMb(Math.round(Number(res.data.defaultIncludedBytes) / (1024 * 1024)) || 350)
      }
      setBulkMsg('')
    } catch (err) {
      setBulkMsg(err.response?.data?.error || 'Could not load platform storage')
      setPlatformStorage({ schoolCount: 0, totalUsedBytes: 0, totalQuotaBytes: 0, nearFullCount: 0, schools: [] })
    }
  }

  const bulkApplyStorage = async () => {
    const mb = Number(bulkIncludedMb)
    if (!Number.isFinite(mb) || mb < 0) {
      setBulkMsg('Enter a valid Included MB')
      return
    }
    const label = bulkResetAddon
      ? `Set ALL schools to ${mb} MB included and RESET every add-on to 0?`
      : `Set ALL schools to ${mb} MB included (keep existing add-ons)?`
    if (!window.confirm(label)) return
    setBulkBusy(true)
    setBulkMsg('')
    try {
      const res = await axios.post(`${API_BASE_URL}/admin/storage/bulk-apply`, {
        includedMb: mb,
        resetAddon: bulkResetAddon,
      })
      setBulkMsg(res.data.message || 'Applied')
      showToast(res.data.message || 'Storage applied to all schools')
      await fetchPlatformStorage()
      fetchSchools()
    } catch (err) {
      setBulkMsg(err.response?.data?.error || 'Bulk apply failed')
    } finally {
      setBulkBusy(false)
    }
  }

  const fetchSchools = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/admin/schools`
      )

      setSchoolList(res.data)
    } catch (err) {
      console.log(err)
    }

    setLoading(false)
  }

  const fetchLogs = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/admin/login-logs`
      )

      setLogs(res.data)
    } catch (err) {
      console.log(err)
    }
  }

  const fetchCeoProfile = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/profile`)
      setCeoEmail(res.data.email || '')
      setNewCeoEmail('')
    } catch (err) {
      console.log(err)
    }
  }

  const fetchDeletionRequests = async () => {
    try {
      setDeletionReqLoading(true)
      const res = await axios.get(`${API_BASE_URL}/ceo/deletion-requests`)
      setDeletionRequests(Array.isArray(res.data?.requests) ? res.data.requests : Array.isArray(res.data) ? res.data : [])
    } catch (err) {
      console.log(err)
      setDeletionRequests([])
    } finally {
      setDeletionReqLoading(false)
    }
  }

  const handleApproveDeletion = async (id) => {
    if (!window.confirm('Approve deletion? School will be locked and data purge scheduled in 14 days.')) return
    try {
      const res = await axios.patch(`${API_BASE_URL}/ceo/deletion-requests/${id}/approve`)
      window.alert(res.data?.message || 'Approved.')
      fetchDeletionRequests()
      fetchSchools()
    } catch (err) {
      window.alert(err.response?.data?.error || 'Approve failed')
    }
  }

  const handleRejectDeletion = async (id) => {
    const reason = window.prompt('Rejection reason (optional):', '') ?? ''
    try {
      const res = await axios.patch(`${API_BASE_URL}/ceo/deletion-requests/${id}/reject`, { reason })
      window.alert(res.data?.message || 'Rejected.')
      fetchDeletionRequests()
    } catch (err) {
      window.alert(err.response?.data?.error || 'Reject failed')
    }
  }

  const fetchPayments = async () => {
    try {
      setPaymentsLoading(true)
      const res = await axios.get(`${API_BASE_URL}/admin/payments`)
      setPayments(res.data.payments || [])
    } catch (err) {
      console.log(err)
    } finally {
      setPaymentsLoading(false)
    }
  }

  const fetchPaymentMethods = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/payment-methods`)
      setPaymentMethods(res.data.methods || [])
    } catch (err) {
      console.log(err)
    }
  }

  const fetchPricing = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/pricing`)
      const p = res.data.pricing || {}
      const next = {
        freeTrial: Number(p.freeTrial) || 0,
        trialDays: Number(p.trialDays) || 30,
        starter: Number(p.starter ?? p.lite) || 2999,
        standard: Number(p.standard) || 5999,
        premium: Number(p.premium ?? p.zk) || 12999,
        studentLimitTrial: Number(p.studentLimitTrial) || 100,
        teacherLimitTrial: Number(p.teacherLimitTrial) || 10,
        teacherLimitStarter: Number(p.teacherLimitStarter) || 15,
        teacherLimitStandard: Number(p.teacherLimitStandard) || 40,
        teacherLimitPremium: Number(p.teacherLimitPremium) || 100,
        studentLimitStarter: Number(p.studentLimitStarter) || 150,
        studentLimitStandard: Number(p.studentLimitStandard) || 500,
        studentLimitPremium: Number(p.studentLimitPremium) || 2000,
        discountPercent: Number(p.discountPercent) || 0,
        discountPercentStarter: Number(p.discountPercentStarter) || 0,
        discountPercentStandard: Number(p.discountPercentStandard) || 0,
        discountPercentPremium: Number(p.discountPercentPremium) || 0,
        promoLabel: p.promoLabel || '',
        yearlyMonthsFree: Number(p.yearlyMonthsFree) || 2,
        promoOnStarter: p.promoOnStarter !== false,
        promoOnStandard: p.promoOnStandard !== false,
        promoOnPremium: p.promoOnPremium !== false,
        listPriceStarter: Number(p.listPriceStarter) || 0,
        listPriceStandard: Number(p.listPriceStandard) || 0,
        listPricePremium: Number(p.listPricePremium) || 0,
        featuresStarter: Array.isArray(p.featuresStarter) ? p.featuresStarter.join('\n') : (p.featuresStarter || ''),
        featuresStandard: Array.isArray(p.featuresStandard) ? p.featuresStandard.join('\n') : (p.featuresStandard || ''),
        featuresPremium: Array.isArray(p.featuresPremium) ? p.featuresPremium.join('\n') : (p.featuresPremium || ''),
      }
      setPricing(next)
      setPricingForm(next)
    } catch (err) {
      console.log(err)
    }
  }

  const fetchNotifications = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/notifications`)
      setNotifications(res.data.notifications || [])
      setNotifCounts(res.data.counts || { pendingPayments: 0, total: 0 })
    } catch (err) {
      console.log(err)
    }
  }

  const handleSavePricing = async () => {
    setPricingError('')
    try {
      setPricingSaving(true)
      const res = await axios.patch(`${API_BASE_URL}/admin/pricing`, {
        freeTrial: Number(pricingForm.freeTrial),
        trialDays: Number(pricingForm.trialDays) || 30,
        starter: Number(pricingForm.starter),
        standard: Number(pricingForm.standard),
        premium: Number(pricingForm.premium),
        studentLimitTrial: Number(pricingForm.studentLimitTrial),
        teacherLimitTrial: Number(pricingForm.teacherLimitTrial) || 10,
        teacherLimitStarter: Number(pricingForm.teacherLimitStarter) || 15,
        teacherLimitStandard: Number(pricingForm.teacherLimitStandard) || 40,
        teacherLimitPremium: Number(pricingForm.teacherLimitPremium) || 100,
        studentLimitStarter: Number(pricingForm.studentLimitStarter),
        studentLimitStandard: Number(pricingForm.studentLimitStandard),
        studentLimitPremium: Number(pricingForm.studentLimitPremium),
        discountPercent: Number(pricingForm.discountPercent) || 0,
        discountPercentStarter: Number(pricingForm.discountPercentStarter) || 0,
        discountPercentStandard: Number(pricingForm.discountPercentStandard) || 0,
        discountPercentPremium: Number(pricingForm.discountPercentPremium) || 0,
        promoLabel: pricingForm.promoLabel || '',
        yearlyMonthsFree: Number(pricingForm.yearlyMonthsFree) || 0,
        promoOnStarter: Boolean(pricingForm.promoOnStarter),
        promoOnStandard: Boolean(pricingForm.promoOnStandard),
        promoOnPremium: Boolean(pricingForm.promoOnPremium),
        listPriceStarter: Number(pricingForm.listPriceStarter) || 0,
        listPriceStandard: Number(pricingForm.listPriceStandard) || 0,
        listPricePremium: Number(pricingForm.listPricePremium) || 0,
        featuresStarter: String(pricingForm.featuresStarter || ''),
        featuresStandard: String(pricingForm.featuresStandard || ''),
        featuresPremium: String(pricingForm.featuresPremium || ''),
      })
      const p = res.data.pricing
      const next = {
        freeTrial: Number(p.freeTrial) || 0,
        trialDays: Number(p.trialDays) || 30,
        starter: Number(p.starter) || 0,
        standard: Number(p.standard) || 0,
        premium: Number(p.premium) || 0,
        studentLimitTrial: Number(p.studentLimitTrial) || 100,
        teacherLimitTrial: Number(p.teacherLimitTrial) || 10,
        teacherLimitStarter: Number(p.teacherLimitStarter) || 15,
        teacherLimitStandard: Number(p.teacherLimitStandard) || 40,
        teacherLimitPremium: Number(p.teacherLimitPremium) || 100,
        studentLimitStarter: Number(p.studentLimitStarter) || 150,
        studentLimitStandard: Number(p.studentLimitStandard) || 500,
        studentLimitPremium: Number(p.studentLimitPremium) || 2000,
        discountPercent: Number(p.discountPercent) || 0,
        discountPercentStarter: Number(p.discountPercentStarter) || 0,
        discountPercentStandard: Number(p.discountPercentStandard) || 0,
        discountPercentPremium: Number(p.discountPercentPremium) || 0,
        promoLabel: p.promoLabel || '',
        yearlyMonthsFree: Number(p.yearlyMonthsFree) || 0,
        promoOnStarter: p.promoOnStarter !== false,
        promoOnStandard: p.promoOnStandard !== false,
        promoOnPremium: p.promoOnPremium !== false,
        listPriceStarter: Number(p.listPriceStarter) || 0,
        listPriceStandard: Number(p.listPriceStandard) || 0,
        listPricePremium: Number(p.listPricePremium) || 0,
        featuresStarter: Array.isArray(p.featuresStarter) ? p.featuresStarter.join('\n') : '',
        featuresStandard: Array.isArray(p.featuresStandard) ? p.featuresStandard.join('\n') : '',
        featuresPremium: Array.isArray(p.featuresPremium) ? p.featuresPremium.join('\n') : '',
      }
      setPricing(next)
      setPricingForm(next)
      showToast('Pricing updated — schools will see new rates')
    } catch (err) {
      setPricingError(err.response?.data?.error || 'Unable to update pricing')
    } finally {
      setPricingSaving(false)
    }
  }

  const fetchAiConfig = async () => {
    setAiError('')
    try {
      const res = await axios.get(`${API_BASE_URL}/ceo/ai-config`)
      setAiConfig(res.data.config)
      setAiForm(JSON.parse(JSON.stringify(res.data.config)))
      setAiGatewayOk(Boolean(res.data.gatewayConfigured))
    } catch (err) {
      setAiError(err.response?.data?.error || 'Failed to load AI config')
    }
  }

  const fetchPlanAccess = async () => {
    setPlanAccessMsg('')
    try {
      const res = await axios.get(`${API_BASE_URL}/ceo/platform-settings`)
      setPlanAccessForm({
        graceDays: res.data.graceDays ?? 3,
        purgeDays: res.data.purgeDays ?? 4,
        features: res.data.features || {},
        customModules: res.data.customModules || [],
        planLimits: res.data.planLimits || res.data.defaultLimits || {},
      })
    } catch (err) {
      setPlanAccessMsg(err.response?.data?.error || 'Failed to load plan access')
    }
  }

  const savePlanAccess = async () => {
    if (!planAccessForm) return
    setPlanAccessSaving(true)
    setPlanAccessMsg('')
    try {
      const res = await axios.patch(`${API_BASE_URL}/ceo/platform-settings`, {
        graceDays: Number(planAccessForm.graceDays),
        purgeDays: Number(planAccessForm.purgeDays),
        features: planAccessForm.features,
        customModules: planAccessForm.customModules,
        planLimits: planAccessForm.planLimits || {},
      })
      setPlanAccessForm({
        graceDays: res.data.graceDays,
        purgeDays: res.data.purgeDays,
        features: res.data.features || {},
        customModules: res.data.customModules || [],
        planLimits: res.data.planLimits || planAccessForm.planLimits || {},
      })
      showToast(res.data.message || 'Plan access, limits & grace saved')
      setPlanAccessMsg('Saved — live on website now (hard-refresh school admin if needed)')
    } catch (err) {
      setPlanAccessMsg(err.response?.data?.error || 'Save failed')
    } finally {
      setPlanAccessSaving(false)
    }
  }

  const toggleFeaturePlan = (featKey, planKey) => {
    if (!planAccessForm) return
    const cur = planAccessForm.features?.[featKey] || { starter: false, standard: false, premium: false }
    setPlanAccessForm({
      ...planAccessForm,
      features: {
        ...planAccessForm.features,
        [featKey]: { ...cur, [planKey]: !cur[planKey] },
      },
    })
  }

  const addCustomModule = () => {
    if (!planAccessForm) return
    const key = (newCustomModule.key || '').trim().replace(/\s+/g, '_').toLowerCase()
    const label = (newCustomModule.label || '').trim()
    if (!key || !label) {
      setPlanAccessMsg('Module key and label required')
      return
    }
    if ((planAccessForm.customModules || []).some((m) => m.key === key) || planAccessForm.features?.[key]) {
      setPlanAccessMsg('Module key already exists')
      return
    }
    setPlanAccessForm({
      ...planAccessForm,
      features: {
        ...planAccessForm.features,
        [key]: { starter: false, standard: true, premium: true },
      },
      customModules: [
        ...(planAccessForm.customModules || []),
        { key, label, path: (newCustomModule.path || '').trim(), starter: false, standard: true, premium: true },
      ],
    })
    setNewCustomModule({ key: '', label: '', path: '' })
    setPlanAccessMsg('Module added — click Save to apply')
  }


  const clearAllAiOverrides = async () => {
    if (!window.confirm('Clear AI limit overrides on ALL schools? Every school will use the plan table in AI Control (Trial / Starter / Standard / Premium). Per-school AI Limits will be empty until you set them again.')) return
    setAiClearOverridesBusy(true)
    try {
      const res = await axios.post(`${API_BASE_URL}/ceo/ai-config/clear-school-overrides`)
      showToast(res.data.message || 'Overrides cleared')
    } catch (err) {
      setAiError(err.response?.data?.error || 'Clear overrides failed')
    } finally {
      setAiClearOverridesBusy(false)
    }
  }

  const handleSaveAiConfig = async () => {
    if (!aiForm) return
    setAiSaving(true)
    setAiError('')
    try {
      const res = await axios.patch(`${API_BASE_URL}/ceo/ai-config`, {
        killSwitch: Boolean(aiForm.killSwitch),
        webSearchEnabled: Boolean(aiForm.webSearchEnabled),
        generalModelId: aiForm.generalModelId,
        erpModelId: aiForm.erpModelId,
        insightsModelId: aiForm.insightsModelId,
        askModelId: aiForm.askModelId,
        searchModelId: aiForm.searchModelId,
        searchFallbackModelId: aiForm.searchFallbackModelId,
        insightsProvider: aiForm.insightsProvider,
        askProvider: aiForm.askProvider,
        webAnswerProvider: aiForm.webAnswerProvider,
        fallbackProvider: aiForm.fallbackProvider,
        monthlySoftCapUsd: Number(aiForm.monthlySoftCapUsd) || 0,
        models: aiForm.models || [],
        planQuotas: aiForm.planQuotas || {},
      })
      setAiConfig(res.data.config)
      setAiForm(JSON.parse(JSON.stringify(res.data.config)))
      setAiGatewayOk(Boolean(res.data.gatewayConfigured))
      showToast('AI platform settings saved')
    } catch (err) {
      setAiError(err.response?.data?.error || 'Save failed')
    }
    setAiSaving(false)
  }

  const addAiModel = () => {
    const id = (newModelId || '').trim()
    if (!id || !aiForm) return
    const models = [...(aiForm.models || [])]
    if (models.some((m) => m.id === id)) {
      setAiError('Model id already exists')
      return
    }
    models.push({ id, label: (newModelLabel || '').trim() || id, role: newModelRole, enabled: true })
    setAiForm({ ...aiForm, models })
    setNewModelId('')
    setNewModelLabel('')
    setAiError('')
  }

  const removeAiModel = (id) => {
    if (!aiForm) return
    setAiForm({ ...aiForm, models: (aiForm.models || []).filter((m) => m.id !== id) })
  }

  const showToast = (msg) => {
    setToast(msg)

    setTimeout(() => {
      setToast('')
    }, 3000)
  }

  const toggleBlock = async (id, name) => {
    try {
      const res = await axios.patch(
        `${API_BASE_URL}/admin/toggle-block/${id}`
      )

      showToast(
        res.data.message.includes('true')
          ? `🔒 ${name} blocked!`
          : `✅ ${name} unblocked!`
      )

      fetchSchools()
    } catch (err) {
      console.log(err)
    }
  }

  const deleteSchool = async (id, name) => {
    if (
      !window.confirm(
        `Are you sure you want to permanently delete "${name}"? This will delete all their students, teachers, and attendance records. This cannot be undone!`
      )
    ) {
      return
    }

    try {
      const res = await axios.delete(
        `${API_BASE_URL}/admin/delete-school/${id}`
      )

      showToast(`🗑️ ${res.data.message}`)

      fetchSchools()
    } catch (err) {
      console.log(err)
    }
  }

  const handleExtend = async () => {
    try {
      const days = Number(extendDays)
      if (!Number.isFinite(days) || days <= 0) {
        showToast('❌ Enter a valid number of days')
        return
      }
      const res = await axios.patch(
        `${API_BASE_URL}/admin/extend-trial/${extendModal._id}`,
        {
          days,
          plan: String(extendPlan || 'standard').toLowerCase(),
        }
      )

      showToast(
        res.data?.message
          ? `✅ ${res.data.message}`
          : `✅ ${extendModal.schoolName}'s plan extended successfully!`
      )

      setExtendModal(null)
      fetchSchools()
    } catch (err) {
      console.log(err)
      showToast(
        `❌ ${err.response?.data?.error || err.message || 'Extend plan failed'}`
      )
    }
  }

  const ceoLogout = () => {
    localStorage.removeItem('ceoAuthToken')
    navigate('/')
  }

  const handleCeoPasswordChange = async () => {
    setPasswordError('')

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError('Please fill all password fields.')
      return
    }

    if (newPassword.length < 12) {
      setPasswordError('New password must be at least 12 characters long.')
      return
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm password do not match.')
      return
    }

    if (currentPassword === newPassword) {
      setPasswordError('New password must be different from current password.')
      return
    }

    try {
      setPasswordSaving(true)

      await axios.patch(`${API_BASE_URL}/admin/change-password`, {
        currentPassword,
        newPassword,
        confirmPassword,
      })

      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      showToast('🔐 Password changed successfully!')
    } catch (err) {
      setPasswordError(
        err.response?.data?.error ||
          'Unable to change password. Please try again.'
      )
    } finally {
      setPasswordSaving(false)
    }
  }

  const handleCeoEmailChange = async () => {
    setEmailError('')
    if (!newCeoEmail || !emailPassword) {
      setEmailError('New email and current password are required.')
      return
    }
    try {
      setEmailSaving(true)
      const res = await axios.patch(`${API_BASE_URL}/admin/change-email`, {
        newEmail: newCeoEmail,
        currentPassword: emailPassword,
      })
      if (res.data.token) {
        localStorage.setItem('ceoAuthToken', res.data.token)
      }
      setCeoEmail(res.data.email)
      setNewCeoEmail(res.data.email)
      setEmailPassword('')
      showToast('Email updated successfully')
    } catch (err) {
      setEmailError(err.response?.data?.error || 'Unable to update email.')
    } finally {
      setEmailSaving(false)
    }
  }


  const fetchSiteContent = async () => {
    try {
      setSiteContentLoading(true)
      setSiteContentMsg('')
      const res = await axios.get(`${API_BASE_URL}/ceo/site-content`)
      setSiteContentForm(res.data.content || null)
    } catch (err) {
      setSiteContentMsg(err.response?.data?.error || 'Failed to load site content')
      setSiteContentForm(null)
    } finally {
      setSiteContentLoading(false)
    }
  }

  const saveSiteContent = async () => {
    if (!siteContentForm) return
    try {
      setSiteContentSaving(true)
      setSiteContentMsg('')
      const res = await axios.patch(`${API_BASE_URL}/ceo/site-content`, siteContentForm)
      setSiteContentForm(res.data.content || siteContentForm)
      setSiteContentMsg(res.data.message || 'Saved')
      showToast('Site content saved')
    } catch (err) {
      setSiteContentMsg(err.response?.data?.error || 'Save failed')
    } finally {
      setSiteContentSaving(false)
    }
  }

  const handleApprovePayment = async (id) => {
    try {
      await axios.patch(`${API_BASE_URL}/admin/payments/${id}/approve`)
      showToast('Payment approved. Invoice generated.')
      fetchPayments()
      fetchSchools()
      fetchNotifications()
    } catch (err) {
      showToast(err.response?.data?.error || 'Approve failed')
    }
  }

  const handleRejectPayment = async (id) => {
    const reason = window.prompt('Rejection reason (optional):') || ''
    try {
      await axios.patch(`${API_BASE_URL}/admin/payments/${id}/reject`, { reason })
      showToast('Payment rejected')
      fetchPayments()
    } catch (err) {
      showToast(err.response?.data?.error || 'Reject failed')
    }
  }

  const resetMethodForm = () => {
    setEditingMethodId(null)
    setMethodForm({
      type: 'jazzcash', label: '', accountDetail: '', accountTitle: '', instructions: '', isActive: true
    })
    setMethodError('')
  }

  const handleSaveMethod = async () => {
    setMethodError('')
    if (!methodForm.label || !methodForm.accountDetail) {
      setMethodError('Label and account detail are required.')
      return
    }
    try {
      setMethodSaving(true)
      if (editingMethodId) {
        await axios.patch(`${API_BASE_URL}/admin/payment-methods/${editingMethodId}`, methodForm)
        showToast('Payment method updated')
      } else {
        await axios.post(`${API_BASE_URL}/admin/payment-methods`, methodForm)
        showToast('Payment method added')
      }
      resetMethodForm()
      fetchPaymentMethods()
    } catch (err) {
      setMethodError(err.response?.data?.error || 'Save failed')
    } finally {
      setMethodSaving(false)
    }
  }

  const handleEditMethod = (m) => {
    setEditingMethodId(m._id)
    setMethodForm({
      type: m.type,
      label: m.label,
      accountDetail: m.accountDetail,
      accountTitle: m.accountTitle || '',
      instructions: m.instructions || '',
      isActive: m.isActive !== false,
    })
  }

  const handleDeleteMethod = async (id) => {
    if (!window.confirm('Delete this payment method?')) return
    try {
      await axios.delete(`${API_BASE_URL}/admin/payment-methods/${id}`)
      showToast('Payment method deleted')
      fetchPaymentMethods()
    } catch (err) {
      showToast(err.response?.data?.error || 'Delete failed')
    }
  }

  // Calendar-day difference (local) so list + notifications match
  const daysLeft = (expiryDate) => {
    if (!expiryDate) return 0
    const now = new Date()
    const exp = new Date(expiryDate)
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const startExp = new Date(exp.getFullYear(), exp.getMonth(), exp.getDate())
    const days = Math.round((startExp - startToday) / (1000 * 60 * 60 * 24))
    return days > 0 ? days : 0
  }

  const planLabel = (plan) => {
    if (plan === 'free_trial') {
      return {
        text: 'Free Trial',
        bg: '#ecfdf5',
        color: '#059669'
      }
    }

    if (plan === 'starter' || plan === 'lite') {
      return {
        text: 'Starter',
        bg: '#e0f2fe',
        color: '#0ea5e9'
      }
    }

    if (plan === 'standard') {
      return {
        text: 'Standard',
        bg: '#e0f2fe',
        color: '#0284c7'
      }
    }

    if (plan === 'premium' || plan === 'zk') {
      return {
        text: 'Premium',
        bg: '#f5f3ff',
        color: '#7c3aed'
      }
    }

    return {
      text: plan,
      bg: '#f1f5f9',
      color: '#475569'
    }
  }

  const formatDateTime = (dateStr) => {
    const d = new Date(dateStr)

    return d.toLocaleString('en-PK', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  // REAL REVENUE CALCULATION (from CEO Pricing)
  const planPrices = {
    free_trial: pricing.freeTrial || 0,
    starter: pricing.starter || 0,
    standard: pricing.standard || 0,
    premium: pricing.premium || 0,
    lite: pricing.starter || 0,
    zk: pricing.premium || 0,
  }

  const starterSchools = schoolList.filter(s => s.plan === 'starter' || s.plan === 'lite').length
  const standardSchools = schoolList.filter(s => s.plan === 'standard').length
  const premiumSchools = schoolList.filter(s => s.plan === 'premium' || s.plan === 'zk').length
  const trialSchools = schoolList.filter(s => s.plan === 'free_trial').length
  const liteSchools = starterSchools
  const zkSchools = premiumSchools + standardSchools

  const monthlyRevenue =
    (starterSchools * planPrices.starter) +
    (standardSchools * planPrices.standard) +
    (premiumSchools * planPrices.premium)

  const filteredSchools = schoolList.filter((s) => {
    const q = schoolSearch.trim().toLowerCase()
    if (q) {
      const hay = `${s.schoolName || ''} ${s.adminEmail || ''} ${s.city || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    if (schoolPlanFilter !== 'all' && s.plan !== schoolPlanFilter) return false
    const expired = s.expiryDate && new Date(s.expiryDate) < new Date()
    if (schoolStatusFilter === 'active' && (s.blocked || expired)) return false
    if (schoolStatusFilter === 'blocked' && !s.blocked) return false
    if (schoolStatusFilter === 'expired' && !expired) return false
    return true
  })

  const filteredPayments = payments.filter((p) => {
    if (paymentStatusFilter === 'all') return true
    return p.status === paymentStatusFilter
  })

  const filteredLogs = logs.filter((log) => {
    const q = logSearch.trim().toLowerCase()
    if (!q) return true
    const hay = `${log.schoolName || ''} ${log.email || ''} ${log.ip || ''}`.toLowerCase()
    return hay.includes(q)
  })

  const pendingPaymentCount = payments.filter((p) => p.status === 'pending').length
  const expiringSoonCount = schoolList.filter((s) => {
    if (!s.expiryDate || s.blocked) return false
    const d = daysLeft(s.expiryDate)
    return d >= 1 && d <= 7
  }).length

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK').format(amount)
  }

  const navItems = [
    {
      id: 'overview',
      icon: '📊',
      label: 'Dashboard'
    },
    {
      id: 'schools',
      icon: '🏫',
      label: 'All Schools'
    },
    {
      id: 'logins',
      icon: '🔍',
      label: 'Login Logs'
    },
    {
      id: 'payments',
      icon: '💳',
      label: 'Payments'
    },
    {
      id: 'methods',
      icon: '🏦',
      label: 'Pay Methods'
    },
    {
      id: 'pricing',
      icon: '💰',
      label: 'Pricing'
    },
    {
      id: 'site-content',
      icon: '📄',
      label: 'Site & Legal'
    },
    {
      id: 'deletion-requests',
      icon: '🗑️',
      label: 'Data Deletion'
    },
    {
      id: 'storage',
      icon: '💾',
      label: 'Storage'
    },
    {
      id: 'modules',
      icon: '🧩',
      label: 'Modules'
    },
    {
      id: 'plan-access',
      icon: '🛡️',
      label: 'Plan Access'
    },
    {
      id: 'ai-control',
      icon: '✦',
      label: 'AI Control'
    },
    {
      id: 'security',
      icon: '🔐',
      label: 'Security'
    }
  ]

  const totalSchools = schoolList.length

  const blockedSchools = schoolList.filter(
    s => s.blocked
  ).length

  const expiredSchools = schoolList.filter(
    s => new Date(s.expiryDate) < new Date()
  ).length

  const activeSchools = schoolList.filter(
    s =>
      !s.blocked &&
      new Date(s.expiryDate) >= new Date()
  ).length

  return (
    <div
      className="flex min-h-screen"
      style={{ background: 'var(--app-bg)', color: 'var(--app-text)' }}
    >

      {/* CEO SIDEBAR */}
      <aside
        className="fixed left-0 top-0 bottom-0 flex flex-col"
        style={{
          width: '240px',
          background: '#082f49'
        }}
      >

        <div
          className="flex items-center gap-3 px-5 py-6"
          style={{
            borderBottom:
              '1px solid rgba(255,255,255,0.08)'
          }}
        >
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
            style={{
              background:
                'linear-gradient(135deg,#ef4444,#dc2626)'
            }}
          >
            🛡️
          </div>

          <div>
            <div
              className="text-white font-bold text-sm"
              style={{
                fontFamily: 'Syne,sans-serif'
              }}
            >
              CEO Panel
            </div>

            <div
              className="text-xs"
              style={{
                color: 'rgba(255,255,255,0.4)'
              }}
            >
              Synapse EduCore
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1 px-3 py-5 flex-1">
          {navItems.map(item => (
            <div
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer text-sm font-medium transition-all"
              style={{
                background:
                  activePage === item.id
                    ? 'rgba(239,68,68,0.2)'
                    : 'transparent',

                color:
                  activePage === item.id
                    ? '#fff'
                    : 'rgba(255,255,255,0.5)'
              }}
            >
              <span>{item.icon}</span>
              {item.label}
            </div>
          ))}
        </div>

        <div
          className="px-3 pb-5"
          style={{
            borderTop:
              '1px solid rgba(255,255,255,0.08)',
            paddingTop: '16px'
          }}
        >
          <div
            onClick={ceoLogout}
            className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer text-sm"
            style={{
              color: '#f87171'
            }}
          >
            <span>🚪</span>
            Logout
          </div>
        </div>
      </aside>

      {/* MAIN */}
      <div
        style={{
          marginLeft: '240px',
          flex: 1
        }}
      >

        {/* TOPBAR */}
        <div
          className="flex items-center gap-4 px-8"
          style={{
            height: '64px',
            background: 'var(--app-header)',
            color: 'var(--app-text)',
            borderBottom: '1px solid var(--app-border)',
            position: 'sticky',
            top: 0,
            zIndex: 50
          }}
        >
          <h2
            className="flex-1 font-bold text-xl"
            style={{
              fontFamily: 'Syne,sans-serif'
            }}
          >
            {navItems.find(
              n => n.id === activePage
            )?.label}
          </h2>

          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((o) => !o)}
              className="relative w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--app-icon-btn)', color: 'var(--app-icon-btn-text)', border: 'none', cursor: 'pointer' }}
              title="Notifications"
            >
              <span style={{ fontSize: 18 }}>🔔</span>
              {(notifCounts.pendingPayments > 0 || pendingPaymentCount > 0) && (
                <span
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full text-white text-[10px] font-bold flex items-center justify-center"
                  style={{ background: '#ef4444' }}
                >
                  {Math.max(notifCounts.pendingPayments || 0, pendingPaymentCount)}
                </span>
              )}
            </button>
            {notifOpen && (
              <div
                className="absolute right-0 mt-2 w-[360px] max-h-[420px] overflow-y-auto rounded-2xl bg-white shadow-2xl z-50"
                style={{ border: '1px solid #e2e8f0' }}
              >
                <div className="px-4 py-3 flex items-center justify-between" style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <div className="font-bold text-sm">Notifications</div>
                  <button type="button" onClick={() => { fetchNotifications(); }} className="text-xs font-semibold" style={{ color: '#0284c7', background: 'none', border: 'none', cursor: 'pointer' }}>Refresh</button>
                </div>
                {notifications.length === 0 ? (
                  <div className="px-4 py-10 text-center text-sm text-slate-400">All clear</div>
                ) : (
                  notifications.slice(0, 25).map((n) => (
                    <div key={n.id} className="px-4 py-3" style={{ borderBottom: '1px solid var(--app-card-2)' }}>
                      <div className="flex items-start gap-2">
                        <span
                          className="mt-1 w-2 h-2 rounded-full shrink-0"
                          style={{
                            background:
                              n.severity === 'danger' ? '#ef4444' :
                              n.severity === 'warning' ? '#f59e0b' :
                              n.severity === 'success' ? '#10b981' : '#0ea5e9'
                          }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">{n.title}</div>
                          <div className="text-xs mt-0.5" style={{ color: '#64748b' }}>{n.message}</div>
                          <div className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>
                            {n.createdAt ? new Date(n.createdAt).toLocaleString('en-PK') : ''}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <div
            className="px-3 py-1 rounded-full text-white text-xs font-bold"
            style={{
              background:
                'linear-gradient(135deg,#ef4444,#dc2626)'
            }}
          >
            CEO ACCESS
          </div>

          <div
            className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm"
            style={{
              background:
                'linear-gradient(135deg,#ef4444,#dc2626)'
            }}
          >
            MV
          </div>
        </div>

        <div className="p-8">

          {/* TOAST */}
          {toast && (
            <div
              className="fixed top-6 right-6 z-50 px-5 py-3 rounded-xl text-white font-semibold text-sm"
              style={{
                background: '#0c4a6e',
                boxShadow:
                  '0 8px 32px rgba(0,0,0,0.2)'
              }}
            >
              {toast}
            </div>
          )}

          {loading ? (
            <div className="text-center py-20 text-slate-400">
              Loading...
            </div>
          ) : (
            <>

              {/* OVERVIEW */}
              {activePage === 'overview' && (

                <div>

                  {/* STATS */}
                  <div className="grid grid-cols-5 gap-5 mb-7">

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0',
                        boxShadow:
                          '0 4px 24px rgba(0,0,0,0.05)'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-2"
                        style={{
                          color: '#94a3b8',
                          letterSpacing: '0.8px'
                        }}
                      >
                        Total Schools
                      </div>

                      <div
                        className="font-bold text-3xl mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {totalSchools}
                      </div>

                      <div
                        className="text-xs font-semibold"
                        style={{ color: '#10b981' }}
                      >
                        All registered schools
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0',
                        boxShadow:
                          '0 4px 24px rgba(0,0,0,0.05)'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-2"
                        style={{
                          color: '#94a3b8',
                          letterSpacing: '0.8px'
                        }}
                      >
                        Active Schools
                      </div>

                      <div
                        className="font-bold text-3xl mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {activeSchools}
                      </div>

                      <div
                        className="text-xs font-semibold"
                        style={{ color: '#10b981' }}
                      >
                        Active subscriptions/trials
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0',
                        boxShadow:
                          '0 4px 24px rgba(0,0,0,0.05)'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-2"
                        style={{
                          color: '#94a3b8',
                          letterSpacing: '0.8px'
                        }}
                      >
                        Blocked Schools
                      </div>

                      <div
                        className="font-bold text-3xl mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {blockedSchools}
                      </div>

                      <div
                        className="text-xs font-semibold"
                        style={{ color: '#ef4444' }}
                      >
                        Currently blocked
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0',
                        boxShadow:
                          '0 4px 24px rgba(0,0,0,0.05)'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-2"
                        style={{
                          color: '#94a3b8',
                          letterSpacing: '0.8px'
                        }}
                      >
                        Expired
                      </div>

                      <div
                        className="font-bold text-3xl mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {expiredSchools}
                      </div>

                      <div
                        className="text-xs font-semibold"
                        style={{ color: '#f59e0b' }}
                      >
                        Need attention
                      </div>
                    </div>

                    {/* REAL REVENUE */}
                    <div
                      className="rounded-2xl p-6 border"
                      style={{
                        background:
                          'linear-gradient(135deg,#0c4a6e,#075985)',
                        borderColor: '#0284c7',
                        boxShadow:
                          '0 8px 32px rgba(79,70,229,0.18)'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-2"
                        style={{
                          color:
                            'rgba(255,255,255,0.6)',
                          letterSpacing: '0.8px'
                        }}
                      >
                        Monthly Revenue
                      </div>

                      <div
                        className="font-bold text-2xl mb-1 text-white"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        PKR {formatCurrency(monthlyRevenue)}
                      </div>

                      <div
                        className="text-xs font-semibold"
                        style={{
                          color: '#7dd3fc'
                        }}
                      >
                        Paid plans subscriptions
                      </div>
                    </div>

                  </div>

                  <div className="grid grid-cols-3 gap-4 mb-7">
                    <button type="button" onClick={() => setActivePage('payments')} className="text-left bg-white rounded-2xl p-5 border" style={{ borderColor: '#fed7aa' }}>
                      <div className="text-xs font-bold uppercase" style={{ color: '#c2410c' }}>Pending payments</div>
                      <div className="font-bold text-2xl mt-1" style={{ fontFamily: 'Syne,sans-serif' }}>{pendingPaymentCount}</div>
                    </button>
                    <button type="button" onClick={() => setActivePage('schools')} className="text-left bg-white rounded-2xl p-5 border" style={{ borderColor: '#fde68a' }}>
                      <div className="text-xs font-bold uppercase" style={{ color: '#b45309' }}>Expiring in 7 days</div>
                      <div className="font-bold text-2xl mt-1" style={{ fontFamily: 'Syne,sans-serif' }}>{expiringSoonCount}</div>
                    </button>
                    <button type="button" onClick={() => setActivePage('pricing')} className="text-left bg-white rounded-2xl p-5 border" style={{ borderColor: '#bae6fd' }}>
                      <div className="text-xs font-bold uppercase" style={{ color: '#0369a1' }}>Current Starter / Standard / Premium</div>
                      <div className="font-bold text-lg mt-1" style={{ fontFamily: 'Syne,sans-serif' }}>
                        PKR {formatCurrency(planPrices.lite)} / {formatCurrency(planPrices.zk)}
                      </div>
                    </button>
                  </div>

                  {/* REVENUE BREAKDOWN */}
                  <div className="grid grid-cols-3 gap-5 mb-7">

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-3"
                        style={{
                          color: '#94a3b8'
                        }}
                      >
                        Starter
                      </div>

                      <div
                        className="text-2xl font-bold mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {liteSchools} schools
                      </div>

                      <div
                        className="text-sm"
                        style={{
                          color: '#0284c7'
                        }}
                      >
                        PKR {formatCurrency(
                          liteSchools * planPrices.lite
                        )} / month
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-3"
                        style={{
                          color: '#94a3b8'
                        }}
                      >
                        Premium
                      </div>

                      <div
                        className="text-2xl font-bold mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {zkSchools} schools
                      </div>

                      <div
                        className="text-sm"
                        style={{
                          color: '#7c3aed'
                        }}
                      >
                        PKR {formatCurrency(
                          zkSchools * planPrices.zk
                        )} / month
                      </div>
                    </div>

                    <div
                      className="bg-white rounded-2xl p-6 border"
                      style={{
                        borderColor: '#e2e8f0'
                      }}
                    >
                      <div
                        className="text-xs font-bold uppercase mb-3"
                        style={{
                          color: '#94a3b8'
                        }}
                      >
                        Free Trial
                      </div>

                      <div
                        className="text-2xl font-bold mb-1"
                        style={{
                          fontFamily: 'Syne,sans-serif'
                        }}
                      >
                        {trialSchools} schools
                      </div>

                      <div
                        className="text-sm"
                        style={{
                          color: '#059669'
                        }}
                      >
                        PKR 0 / month
                      </div>
                    </div>

                  </div>

                  {/* REGISTERED SCHOOLS */}
                  <div
                    className="bg-white rounded-2xl border"
                    style={{
                      borderColor: '#e2e8f0'
                    }}
                  >

                    <div
                      className="flex items-center justify-between px-6 py-5"
                      style={{
                        borderBottom:
                          '1px solid #e2e8f0'
                      }}
                    >
                      <h3 className="font-bold text-base">
                        Registered Schools
                      </h3>

                      <span
                        className="text-xs"
                        style={{
                          color: '#94a3b8'
                        }}
                      >
                        🔒 Each school's data is fully isolated
                      </span>
                    </div>

                    {schoolList.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">
                        No schools registered yet
                      </div>
                    ) : (
                      filteredSchools.map((s, i) => {
                        const plan = planLabel(s.plan)
                        const expired =
                          new Date(s.expiryDate) <
                          new Date()

                        return (
                          <div
                            key={s._id}
                            className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50"
                            style={{
                              borderBottom:
                                i <
                                schoolList.length - 1
                                  ? '1px solid #f1f5f9'
                                  : 'none'
                            }}
                          >

                            <div
                              className="w-9 h-9 rounded-xl flex items-center justify-center text-lg"
                              style={{
                                background: '#e0f2fe'
                              }}
                            >
                              🏫
                            </div>

                            <div className="flex-1">

                              <div className="font-semibold text-sm">
                                {s.schoolName}
                              </div>

                              <div
                                className="text-xs"
                                style={{
                                  color: '#94a3b8'
                                }}
                              >
                                {s.city} · Principal:{' '}
                                {s.principalName} ·{' '}
                                {s.phone} ·{' '}
                                {s.adminEmail}
                              </div>

                            </div>

                            <div
                              className="text-sm"
                              style={{
                                color: '#64748b'
                              }}
                            >
                              {expired
                                ? 'Expired'
                                : `${daysLeft(
                                    s.expiryDate
                                  )} days left`}
                            </div>

                            <span
                              className="px-3 py-1 rounded-full text-xs font-bold"
                              style={{
                                background: plan.bg,
                                color: plan.color
                              }}
                            >
                              {plan.text}
                            </span>

                            <button
                              onClick={() =>
                                toggleBlock(
                                  s._id,
                                  s.schoolName
                                )
                              }
                              className="px-3 py-1 rounded-lg text-xs font-bold"
                              style={{
                                background: s.blocked
                                  ? '#ecfdf5'
                                  : '#fef2f2',
                                color: s.blocked
                                  ? '#059669'
                                  : '#ef4444'
                              }}
                            >
                              {s.blocked
                                ? '✅ Unblock'
                                : '🔒 Block'}
                            </button>

                            <button
                              onClick={() =>
                                deleteSchool(
                                  s._id,
                                  s.schoolName
                                )
                              }
                              className="px-3 py-1 rounded-lg text-xs font-bold"
                              style={{
                                background: '#0c4a6e',
                                color: '#fff'
                              }}
                            >
                              🗑️ Delete
                            </button>

                            <button
                              onClick={() =>
                                setExtendModal(s)
                              }
                              className="px-3 py-1 rounded-lg text-xs font-bold"
                              style={{
                                background: '#e0f2fe',
                                color: '#0284c7'
                              }}
                            >
                              📅 Extend
                            </button>

                          </div>
                        )
                      })
                    )}

                  </div>

                </div>
              )}

              {/* ALL SCHOOLS */}
              {activePage === 'schools' && (
                <div
                  className="bg-white rounded-2xl border"
                  style={{
                    borderColor: '#e2e8f0'
                  }}
                >

                  <div
                    className="px-6 py-5"
                    style={{
                      borderBottom:
                        '1px solid #e2e8f0'
                    }}
                  >
                    <h3 className="font-bold text-base">
                      All Registered Schools
                    </h3>
                  </div>

                  {schoolList.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                      No schools registered yet
                    </div>
                  ) : (
                    filteredSchools.map((s, i) => {
                      const plan = planLabel(s.plan)

                      return (
                        <div
                          key={s._id}
                          className="flex items-center gap-4 px-6 py-5 hover:bg-slate-50"
                          style={{
                            borderBottom:
                              i <
                              schoolList.length - 1
                                ? '1px solid #f1f5f9'
                                : 'none'
                          }}
                        >

                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-xl"
                            style={{
                              background: '#e0f2fe'
                            }}
                          >
                            🏫
                          </div>

                          <div className="flex-1">

                            <div className="font-semibold text-sm mb-1">
                              {s.schoolName}
                            </div>

                            <div
                              className="text-xs"
                              style={{
                                color: '#94a3b8'
                              }}
                            >
                              {s.city} · {s.adminEmail} ·{' '}
                              {s.phone}
                            </div>

                            <div
                              className="text-xs mt-1"
                              style={{
                                color: '#94a3b8'
                              }}
                            >
                              Principal:{' '}
                              {s.principalName} · Limit:{' '}
                              {s.studentLimit} students
                              {' · '}
                              Storage:{' '}
                              {fmtMb(s.storageUsedBytes)}/{fmtMb(s.storageQuotaBytes)} MB
                            </div>

                          </div>

                          <span
                            className="px-3 py-1 rounded-full text-xs font-bold"
                            style={{
                              background: plan.bg,
                              color: plan.color
                            }}
                          >
                            {plan.text}
                          </span>

                          <button
                            onClick={() =>
                              toggleBlock(
                                s._id,
                                s.schoolName
                              )
                            }
                            className="px-4 py-2 rounded-xl text-xs font-bold"
                            style={{
                              background: s.blocked
                                ? '#ecfdf5'
                                : '#fef2f2',
                              color: s.blocked
                                ? '#059669'
                                : '#ef4444'
                            }}
                          >
                            {s.blocked
                              ? '✅ Unblock'
                              : '🔒 Block'}
                          </button>

                          <button
                            onClick={() =>
                              openStorageModal(s)
                            }
                            className="px-4 py-2 rounded-xl text-xs font-bold"
                            style={{
                              background: '#e0f2fe',
                              color: '#0369a1'
                            }}
                          >
                            💾 Storage
                          </button>

                          <button
                            type="button"
                            onClick={() => openAiQuotaModal(s)}
                            className="px-4 py-2 rounded-xl text-xs font-bold"
                            style={{ background: '#f3e8ff', color: '#7c3aed' }}
                          >
                            ✨ AI Limits
                          </button>

                          <button
                            onClick={() =>
                              deleteSchool(
                                s._id,
                                s.schoolName
                              )
                            }
                            className="px-4 py-2 rounded-xl text-xs font-bold"
                            style={{
                              background: '#0c4a6e',
                              color: '#fff'
                            }}
                          >
                            🗑️ Delete
                          </button>

                          <button
                            onClick={() =>
                              setExtendModal(s)
                            }
                            className="px-4 py-2 rounded-xl text-xs font-bold"
                            style={{
                              background: '#e0f2fe',
                              color: '#0284c7'
                            }}
                          >
                            📅 Extend
                          </button>

                        </div>
                      )
                    })
                  )}

                </div>
              )}

              {/* LOGIN LOGS */}
              {activePage === 'logins' && (
                <>
                  <div className="mb-5">
                    <input
                      value={logSearch}
                      onChange={(e) => setLogSearch(e.target.value)}
                      placeholder="Search logs by school, email, IP..."
                      className="px-4 py-2.5 rounded-xl border text-sm w-full max-w-md"
                      style={{ borderColor: '#e2e8f0' }}
                    />
                  </div>
                <div
                  className="bg-white rounded-2xl border"
                  style={{
                    borderColor: '#e2e8f0'
                  }}
                >

                  <div
                    className="px-6 py-5"
                    style={{
                      borderBottom:
                        '1px solid #e2e8f0'
                    }}
                  >
                    <h3 className="font-bold text-base">
                      🔍 Login Activity Log
                    </h3>

                    <p
                      className="text-xs mt-1"
                      style={{
                        color: '#94a3b8'
                      }}
                    >
                      Last 50 login attempts — date,
                      time & status
                    </p>
                  </div>

                  {logs.length === 0 ? (
                    <div className="text-center py-16 text-slate-400">
                      No login activity yet
                    </div>
                  ) : (
                    <table className="w-full border-collapse">

                      <thead>
                        <tr
                          style={{
                            background: 'var(--app-card-2)'
                          }}
                        >
                          {[
                            'School',
                            'Email Used',
                            'Date & Time',
                            'Status'
                          ].map(h => (
                            <th
                              key={h}
                              className="text-left px-5 py-3 text-xs font-bold uppercase"
                              style={{
                                color: '#94a3b8',
                                letterSpacing: '0.8px',
                                borderBottom:
                                  '1px solid #e2e8f0'
                              }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {filteredLogs.map(l => (
                          <tr
                            key={l._id}
                            style={{
                              borderTop:
                                '1px solid #f1f5f9'
                            }}
                          >

                            <td className="px-5 py-4 text-sm font-semibold">
                              {l.schoolName}
                            </td>

                            <td
                              className="px-5 py-4 text-sm"
                              style={{
                                color: '#64748b'
                              }}
                            >
                              {l.email}
                            </td>

                            <td
                              className="px-5 py-4 text-sm"
                              style={{
                                color: '#64748b'
                              }}
                            >
                              {formatDateTime(
                                l.createdAt
                              )}
                            </td>

                            <td className="px-5 py-4">

                              <span
                                className="px-3 py-1 rounded-full text-xs font-bold"
                                style={{
                                  background:
                                    l.status ===
                                    'Success'
                                      ? '#ecfdf5'
                                      : l.status ===
                                        'Blocked'
                                      ? '#fef2f2'
                                      : '#fffbeb',

                                  color:
                                    l.status ===
                                    'Success'
                                      ? '#059669'
                                      : l.status ===
                                        'Blocked'
                                      ? '#dc2626'
                                      : '#d97706'
                                }}
                              >
                                {l.status ===
                                'Success'
                                  ? '✓ Success'
                                  : l.status ===
                                    'Blocked'
                                  ? '🔒 Blocked'
                                  : '✗ Failed'}
                              </span>

                            </td>

                          </tr>
                        ))}
                      </tbody>

                    </table>
                  )}

                </div>
                </>
              )}

              {/* PAYMENTS */}
              {activePage === 'payments' && (
                <div>
                  <div className="flex flex-wrap gap-3 mb-5 items-center">
                    {['all', 'pending', 'paid', 'rejected'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPaymentStatusFilter(st)}
                        className="px-4 py-2 rounded-xl text-xs font-bold capitalize"
                        style={{
                          background: paymentStatusFilter === st ? '#0284c7' : '#fff',
                          color: paymentStatusFilter === st ? '#fff' : '#475569',
                          border: '1px solid #e2e8f0',
                          cursor: 'pointer',
                        }}
                      >
                        {st}
                      </button>
                    ))}
                    <div className="text-xs font-semibold" style={{ color: '#94a3b8' }}>{filteredPayments.length} shown</div>
                  </div>
                  <div className="bg-white rounded-2xl border" style={{ borderColor: '#e2e8f0' }}>
                    <div className="px-6 py-5" style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-bold text-base">Payments</h3>
                          <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>
                            Approve pending payments to activate school plans and generate invoices.
                          </p>
                        </div>
                        <a
                          href="/ceo/app"
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white shrink-0"
                          style={{ background: '#dc2626' }}
                        >
                          Open CEO Pay App (mobile)
                        </a>
                      </div>
                      <p className="text-[11px] mt-2" style={{ color: '#64748b' }}>
                        Phone pe install: open <strong>/ceo/app</strong> → browser menu → Add to Home Screen. Alerts + screenshot approve yahin se.
                      </p>
                    </div>
                    {paymentsLoading ? (
                      <div className="text-center py-16 text-slate-400">Loading payments...</div>
                    ) : filteredPayments.length === 0 ? (
                      <div className="text-center py-16 text-slate-400">No payments yet</div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse">
                          <thead>
                            <tr style={{ background: 'var(--app-card-2)' }}>
                              {['School', 'Plan', 'Amount', 'Method', 'Txn ID', 'Proof', 'Status', 'Date', 'Action'].map(h => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold uppercase" style={{ color: '#94a3b8', borderBottom: '1px solid #e2e8f0' }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {filteredPayments.map(p => (
                              <tr key={p._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                                <td className="px-4 py-3 text-sm">
                                  <div className="font-semibold">{p.schoolName || '—'}</div>
                                  <div className="text-xs" style={{ color: '#94a3b8' }}>{p.schoolEmail || ''}</div>
                                </td>
                                <td className="px-4 py-3 text-sm capitalize">{p.plan}</td>
                                <td className="px-4 py-3 text-sm font-semibold">PKR {Number(p.amount).toLocaleString('en-PK')}</td>
                                <td className="px-4 py-3 text-sm">{p.methodLabel}</td>
                                <td className="px-4 py-3 text-sm font-mono text-xs">{p.transactionId}</td>
                                <td className="px-4 py-3 text-sm">
                                  {p.proofImage && (String(p.proofImage).startsWith('data:image') || String(p.proofImage).startsWith('http')) ? (
                                    <button
                                      type="button"
                                      onClick={() => setProofPreview({ src: p.proofImage, school: p.schoolName, txn: p.transactionId })}
                                      className="block"
                                      title="View screenshot"
                                    >
                                      <img src={p.proofImage} alt="Proof" className="h-12 w-12 object-cover rounded-lg border" style={{ borderColor: '#e2e8f0' }} />
                                    </button>
                                  ) : (
                                    <span className="text-xs" style={{ color: '#94a3b8' }}>No SS</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-sm">
                                  <span className="px-2 py-1 rounded-full text-xs font-bold" style={{
                                    background: p.status === 'paid' ? '#ecfdf5' : p.status === 'pending' ? '#fff7ed' : '#fef2f2',
                                    color: p.status === 'paid' ? '#059669' : p.status === 'pending' ? '#c2410c' : '#dc2626'
                                  }}>{p.status}</span>
                                  {p.invoiceNumber && <div className="text-xs mt-1" style={{ color: '#64748b' }}>{p.invoiceNumber}</div>}
                                </td>
                                <td className="px-4 py-3 text-xs" style={{ color: '#64748b' }}>{formatDateTime(p.createdAt)}</td>
                                <td className="px-4 py-3 text-sm">
                                  {p.status === 'pending' && (
                                    <div className="flex gap-2 flex-wrap">
                                      <button onClick={() => handleApprovePayment(p._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ background: '#059669' }}>Approve</button>
                                      <button onClick={() => handleRejectPayment(p._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#fef2f2', color: '#dc2626' }}>Reject</button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* PAYMENT METHODS */}
              {activePage === 'methods' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-base mb-1">{editingMethodId ? 'Edit method' : 'Add payment method'}</h3>
                    <p className="text-xs mb-5" style={{ color: '#94a3b8' }}>These details are shown to schools on the upgrade form.</p>
                    {methodError && (
                      <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626' }}>{methodError}</div>
                    )}
                    <div className="flex flex-col gap-4">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Type</label>
                        <select value={methodForm.type} onChange={e => setMethodForm(f => ({ ...f, type: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }}>
                          <option value="jazzcash">JazzCash</option>
                          <option value="easypaisa">EasyPaisa</option>
                          <option value="bank">Bank Transfer</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Label</label>
                        <input value={methodForm.label} onChange={e => setMethodForm(f => ({ ...f, label: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} placeholder="JazzCash" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Account / Number</label>
                        <input value={methodForm.accountDetail} onChange={e => setMethodForm(f => ({ ...f, accountDetail: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} placeholder="0300-1234567" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Account Title</label>
                        <input value={methodForm.accountTitle} onChange={e => setMethodForm(f => ({ ...f, accountTitle: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} placeholder="Synapse EduCore" />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Instructions</label>
                        <textarea value={methodForm.instructions} onChange={e => setMethodForm(f => ({ ...f, instructions: e.target.value }))} rows={3} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} placeholder="How schools should pay" />
                      </div>
                      <label className="flex items-center gap-2 text-sm" style={{ color: '#475569' }}>
                        <input type="checkbox" checked={methodForm.isActive} onChange={e => setMethodForm(f => ({ ...f, isActive: e.target.checked }))} />
                        Active (visible to schools)
                      </label>
                      <div className="flex gap-3">
                        <button type="button" onClick={handleSaveMethod} disabled={methodSaving} className="px-6 py-3 rounded-xl text-white text-sm font-bold" style={{ background: '#0284c7' }}>
                          {methodSaving ? 'Saving...' : (editingMethodId ? 'Update Method' : 'Add Method')}
                        </button>
                        {editingMethodId && (
                          <button type="button" onClick={resetMethodForm} className="px-6 py-3 rounded-xl text-sm font-semibold" style={{ border: '1.5px solid #e2e8f0', color: '#475569' }}>Cancel</button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-base mb-4">Configured methods</h3>
                    {paymentMethods.length === 0 ? (
                      <div className="text-sm text-slate-400">No methods yet. Add one on the left.</div>
                    ) : (
                      <div className="flex flex-col gap-3">
                        {paymentMethods.map(m => (
                          <div key={m._id} className="p-4 rounded-xl border" style={{ borderColor: '#e2e8f0' }}>
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="font-bold text-sm">{m.label} {!m.isActive && <span className="text-xs font-semibold" style={{ color: '#dc2626' }}>· inactive</span>}</div>
                                <div className="text-sm mt-1" style={{ color: '#475569' }}>{m.accountDetail}</div>
                                {m.accountTitle && <div className="text-xs mt-1" style={{ color: '#94a3b8' }}>{m.accountTitle}</div>}
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => handleEditMethod(m)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#e0f2fe', color: '#0284c7' }}>Edit</button>
                                <button onClick={() => handleDeleteMethod(m._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#fef2f2', color: '#dc2626' }}>Delete</button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}


              {/* PRICING */}


              {activePage === 'deletion-requests' && (
                <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                  <h3 className="font-bold text-base mb-1">School data deletion requests</h3>
                  <p className="text-xs mb-5" style={{ color: '#94a3b8' }}>
                    Schools request deletion from Settings. Approve locks the school and schedules purge in 14 days.
                  </p>
                  {deletionReqLoading ? (
                    <div className="text-slate-400 text-sm">Loading…</div>
                  ) : deletionRequests.length === 0 ? (
                    <div className="text-slate-400 text-sm">No deletion requests yet.</div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-sm">
                        <thead>
                          <tr style={{ background: 'var(--app-card-2)' }}>
                            {['School', 'Email', 'Reason', 'Status', 'Date', 'Action'].map((h) => (
                              <th key={h} className="text-left px-3 py-2 text-xs font-bold uppercase" style={{ color: '#94a3b8' }}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {deletionRequests.map((r) => (
                            <tr key={r._id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                              <td className="px-3 py-3 font-semibold">{r.schoolName}</td>
                              <td className="px-3 py-3 text-xs" style={{ color: '#64748b' }}>{r.schoolEmail}</td>
                              <td className="px-3 py-3 text-xs max-w-[200px] truncate">{r.reason || '—'}</td>
                              <td className="px-3 py-3">
                                <span className="px-2 py-1 rounded-full text-xs font-bold capitalize" style={{
                                  background: r.status === 'pending' ? '#fff7ed' : r.status === 'approved' ? '#ecfdf5' : '#fef2f2',
                                  color: r.status === 'pending' ? '#c2410c' : r.status === 'approved' ? '#059669' : '#dc2626',
                                }}>{r.status}</span>
                                {r.scheduledPurgeAt && (
                                  <div className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>Purge {new Date(r.scheduledPurgeAt).toLocaleDateString()}</div>
                                )}
                              </td>
                              <td className="px-3 py-3 text-xs" style={{ color: '#64748b' }}>{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</td>
                              <td className="px-3 py-3">
                                {r.status === 'pending' && (
                                  <div className="flex gap-2">
                                    <button type="button" onClick={() => handleApproveDeletion(r._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold text-white" style={{ background: '#059669' }}>Approve</button>
                                    <button type="button" onClick={() => handleRejectDeletion(r._id)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#fef2f2', color: '#dc2626' }}>Reject</button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activePage === 'site-content' && (
                <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                  <h3 className="font-bold text-base mb-1">Site contact & legal pages</h3>
                  <p className="text-xs mb-5" style={{ color: '#94a3b8' }}>
                    Changes appear on public pages: / (landing), /about, /privacy, /terms, /refund, /contact.
                    In body text you may type {'{{supportEmail}}'} and {'{{supportPhone}}'} — they are replaced automatically.
                    Landing page lives at route / — school sign-in is /login.
                  </p>
                  {siteContentLoading && <div className="text-sm text-slate-400 mb-4">Loading…</div>}
                  {siteContentMsg && (
                    <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: String(siteContentMsg).toLowerCase().includes('fail') ? '#fef2f2' : '#ecfdf5', color: String(siteContentMsg).toLowerCase().includes('fail') ? '#dc2626' : '#047857' }}>
                      {siteContentMsg}
                    </div>
                  )}
                  {siteContentForm && (
                    <div className="flex flex-col gap-5">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Support email</label>
                          <input
                            value={siteContentForm.supportEmail || ''}
                            onChange={(e) => setSiteContentForm((f) => ({ ...f, supportEmail: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none"
                            style={{ borderColor: '#e2e8f0' }}
                            placeholder="support@yourdomain.com"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Support phone / WhatsApp</label>
                          <input
                            value={siteContentForm.supportPhone || ''}
                            onChange={(e) => setSiteContentForm((f) => ({ ...f, supportPhone: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none"
                            style={{ borderColor: '#e2e8f0' }}
                            placeholder="+92-3xx-xxxxxxx"
                          />
                        </div>
                      </div>
                      {[
                        ['about', 'About Us'],
                        ['privacy', 'Privacy Policy'],
                        ['terms', 'Terms of Service'],
                        ['refund', 'Cancellation & Refund'],
                        ['contact', 'Contact Us'],
                      ].map(([k, label]) => (
                        <div key={k} className="p-4 rounded-2xl border" style={{ borderColor: '#e2e8f0', background: 'var(--app-card-2)' }}>
                          <div className="font-bold text-sm mb-3">{label}</div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Title</label>
                          <input
                            value={siteContentForm[`${k}Title`] || ''}
                            onChange={(e) => setSiteContentForm((f) => ({ ...f, [`${k}Title`]: e.target.value }))}
                            className="w-full px-4 py-2 rounded-xl border text-sm outline-none mb-3"
                            style={{ borderColor: '#e2e8f0', background: '#fff' }}
                          />
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Body (blank line = new paragraph)</label>
                          <textarea
                            rows={8}
                            value={siteContentForm[`${k}Body`] || ''}
                            onChange={(e) => setSiteContentForm((f) => ({ ...f, [`${k}Body`]: e.target.value }))}
                            className="w-full px-4 py-3 rounded-xl border text-sm outline-none font-mono"
                            style={{ borderColor: '#e2e8f0', background: '#fff' }}
                          />
                        </div>
                      ))}

                      {/* Marketing landing page fields — public route / */}
                      <div className="mt-2 pt-6 border-t" style={{ borderColor: '#e2e8f0' }}>
                        <h4 className="font-bold text-sm mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Marketing landing page</h4>
                        <p className="text-xs mb-4" style={{ color: '#94a3b8' }}>
                          Shown on the public home page (/). Book demo uses support phone (WhatsApp) when set.
                        </p>
                        <div className="flex flex-col gap-4">
                          {[
                            ['landingHeadline', 'Headline', 2],
                            ['landingTagline', 'Tagline (under logo)', 1],
                            ['landingOneLiner', 'One-liner under headline', 2],
                            ['landingPrimaryCta', 'Primary button (Book demo)', 1],
                            ['landingSecondaryCta', 'Secondary button (Sign in)', 1],
                            ['landingDemoNote', 'Note under buttons', 2],
                            ['landingF1Title', 'Feature 1 title', 1],
                            ['landingF1Body', 'Feature 1 body', 1],
                            ['landingF2Title', 'Feature 2 title', 1],
                            ['landingF2Body', 'Feature 2 body', 1],
                            ['landingF3Title', 'Feature 3 title', 1],
                            ['landingF3Body', 'Feature 3 body', 1],
                          ].map(([key, label, rows]) => (
                            <div key={key}>
                              <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>{label}</label>
                              {rows > 1 ? (
                                <textarea
                                  rows={rows}
                                  value={siteContentForm[key] || ''}
                                  onChange={(e) => setSiteContentForm((f) => ({ ...f, [key]: e.target.value }))}
                                  className="w-full px-4 py-2 rounded-xl border text-sm outline-none"
                                  style={{ borderColor: '#e2e8f0', background: '#fff' }}
                                />
                              ) : (
                                <input
                                  value={siteContentForm[key] || ''}
                                  onChange={(e) => setSiteContentForm((f) => ({ ...f, [key]: e.target.value }))}
                                  className="w-full px-4 py-2 rounded-xl border text-sm outline-none"
                                  style={{ borderColor: '#e2e8f0', background: '#fff' }}
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={siteContentSaving}
                        onClick={saveSiteContent}
                        className="px-6 py-3 rounded-xl text-white text-sm font-bold self-start"
                        style={{ background: '#0284c7', opacity: siteContentSaving ? 0.7 : 1 }}
                      >
                        {siteContentSaving ? 'Saving…' : 'Save site content'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activePage === 'pricing' && (
                <div className="max-w-3xl">
                  <div className="bg-white rounded-2xl border p-8" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Plan Pricing</h3>
                    <p className="text-sm mb-6" style={{ color: '#64748b' }}>
                      These amounts appear on the school Subscription page and are used for payment requests.
                    </p>
                    {pricingError && (
                      <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626' }}>{pricingError}</div>
                    )}
                    <div className="mb-6 p-5 rounded-2xl border-2" style={{ borderColor: '#bae6fd', background: '#e0f2fe' }}>
                      <h4 className="font-bold text-sm mb-1" style={{ color: '#075985' }}>New school free trial (auto on register)</h4>
                      <p className="text-xs mb-4" style={{ color: '#0ea5e9' }}>
                        Every new registration gets these limits automatically. Schools cannot set their own student count.
                      </p>
                      <div className="grid grid-cols-3 gap-3">
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Trial days</label>
                          <input type="number" min="1" max="365" value={pricingForm.trialDays}
                            onChange={(e) => setPricingForm({ ...pricingForm, trialDays: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                        </div>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Max students (trial)</label>
                          <input type="number" min="1" value={pricingForm.studentLimitTrial}
                            onChange={(e) => setPricingForm({ ...pricingForm, studentLimitTrial: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                        </div>
                        <div>
                          <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Max teachers (trial)</label>
                          <input type="number" min="1" value={pricingForm.teacherLimitTrial}
                            onChange={(e) => setPricingForm({ ...pricingForm, teacherLimitTrial: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-5">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Free Trial (PKR)</label>
                        <input type="number" min="0" value={pricingForm.freeTrial} onChange={(e) => setPricingForm((f) => ({ ...f, freeTrial: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Starter / month (PKR)</label>
                        <input type="number" min="0" value={pricingForm.starter} onChange={(e) => setPricingForm((f) => ({ ...f, starter: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Premium / month (PKR)</label>
                        <input type="number" min="0" value={pricingForm.premium} onChange={(e) => setPricingForm((f) => ({ ...f, premium: e.target.value }))} className="w-full px-4 py-3 rounded-xl border-2 text-sm" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Standard (PKR / month)</label>
                        <input type="number" min="0" value={pricingForm.standard}
                          onChange={(e) => setPricingForm({ ...pricingForm, standard: e.target.value })}
                          className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>

                        <label className="text-xs font-semibold text-slate-500 mt-3 block">Was / list price (strikethrough, 0 = hide)</label>
                        <div className="grid grid-cols-3 gap-2 mt-1">
                          <input type="number" min="0" placeholder="Starter was" value={pricingForm.listPriceStarter}
                            onChange={(e) => setPricingForm({ ...pricingForm, listPriceStarter: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border text-sm" />
                          <input type="number" min="0" placeholder="Standard was" value={pricingForm.listPriceStandard}
                            onChange={(e) => setPricingForm({ ...pricingForm, listPriceStandard: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border text-sm" />
                          <input type="number" min="0" placeholder="Premium was" value={pricingForm.listPricePremium}
                            onChange={(e) => setPricingForm({ ...pricingForm, listPricePremium: e.target.value })}
                            className="w-full px-2 py-1.5 rounded-lg border text-sm" />
                        </div>

                      </div>
                    </div>
                    <div className="mb-4">
                      <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>
                    <div className="mb-4 p-4 rounded-xl border" style={{ borderColor: '#e2e8f0', background: 'var(--app-card-2)' }}>
                      <div className="text-xs font-bold mb-2" style={{ color: '#475569' }}>Promo % off — each plan separate (0–90)</div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                        <div>
                          <label className="text-[11px] font-semibold block mb-1" style={{ color: '#64748b' }}>Starter %</label>
                          <input type="number" min="0" max="90" value={pricingForm.discountPercentStarter}
                            onChange={(e) => setPricingForm({ ...pricingForm, discountPercentStarter: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#e2e8f0' }} />
                          <label className="flex items-center gap-2 mt-2 text-xs font-semibold cursor-pointer">
                            <input type="checkbox" checked={!!pricingForm.promoOnStarter}
                              onChange={(e) => setPricingForm({ ...pricingForm, promoOnStarter: e.target.checked })} />
                            Show on Starter
                          </label>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold block mb-1" style={{ color: '#64748b' }}>Standard %</label>
                          <input type="number" min="0" max="90" value={pricingForm.discountPercentStandard}
                            onChange={(e) => setPricingForm({ ...pricingForm, discountPercentStandard: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#e2e8f0' }} />
                          <label className="flex items-center gap-2 mt-2 text-xs font-semibold cursor-pointer">
                            <input type="checkbox" checked={!!pricingForm.promoOnStandard}
                              onChange={(e) => setPricingForm({ ...pricingForm, promoOnStandard: e.target.checked })} />
                            Show on Standard
                          </label>
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold block mb-1" style={{ color: '#64748b' }}>Premium %</label>
                          <input type="number" min="0" max="90" value={pricingForm.discountPercentPremium}
                            onChange={(e) => setPricingForm({ ...pricingForm, discountPercentPremium: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg border text-sm" style={{ borderColor: '#e2e8f0' }} />
                          <label className="flex items-center gap-2 mt-2 text-xs font-semibold cursor-pointer">
                            <input type="checkbox" checked={!!pricingForm.promoOnPremium}
                              onChange={(e) => setPricingForm({ ...pricingForm, promoOnPremium: e.target.checked })} />
                            Show on Premium
                          </label>
                        </div>
                      </div>
                      <p className="text-xs" style={{ color: '#64748b' }}>
                        Pay price = fields above (Starter/Standard/Premium / month). “Was” = list prices. Each plan’s % is only a badge — not one global discount for all.
                      </p>
                    </div>
Promo label</label>
                      <input value={pricingForm.promoLabel}
                        onChange={(e) => setPricingForm({ ...pricingForm, promoLabel: e.target.value })}
                        placeholder="e.g. Back to school 20% off"
                        className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                    </div>
                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Yearly months free</label>
                        <input type="number" min="0" max="6" value={pricingForm.yearlyMonthsFree}
                          onChange={(e) => setPricingForm({ ...pricingForm, yearlyMonthsFree: e.target.value })}
                          className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Student limit · Standard</label>
                        <input type="number" min="1" value={pricingForm.studentLimitStandard}
                          onChange={(e) => setPricingForm({ ...pricingForm, studentLimitStandard: e.target.value })}
                          className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Limit · Trial</label>
                        <input type="number" min="1" value={pricingForm.studentLimitTrial}
                          onChange={(e) => setPricingForm({ ...pricingForm, studentLimitTrial: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Limit · Starter</label>
                        <input type="number" min="1" value={pricingForm.studentLimitStarter}
                          onChange={(e) => setPricingForm({ ...pricingForm, studentLimitStarter: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Limit · Premium</label>
                        <input type="number" min="1" value={pricingForm.studentLimitPremium}
                          onChange={(e) => setPricingForm({ ...pricingForm, studentLimitPremium: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 mb-4">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Teachers · Starter</label>
                        <input type="number" min="1" value={pricingForm.teacherLimitStarter}
                          onChange={(e) => setPricingForm({ ...pricingForm, teacherLimitStarter: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Teachers · Standard</label>
                        <input type="number" min="1" value={pricingForm.teacherLimitStandard}
                          onChange={(e) => setPricingForm({ ...pricingForm, teacherLimitStandard: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Teachers · Premium</label>
                        <input type="number" min="1" value={pricingForm.teacherLimitPremium}
                          onChange={(e) => setPricingForm({ ...pricingForm, teacherLimitPremium: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                    </div>
                    <p className="text-xs mb-2" style={{ color: '#64748b' }}>Feature bullets (one per line) — shown on school Subscription page</p>
                    <div className="grid grid-cols-1 gap-3 mb-6">
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Starter features</label>
                        <textarea rows={3} value={pricingForm.featuresStarter}
                          onChange={(e) => setPricingForm({ ...pricingForm, featuresStarter: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Standard features</label>
                        <textarea rows={3} value={pricingForm.featuresStandard}
                          onChange={(e) => setPricingForm({ ...pricingForm, featuresStandard: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                      <div>
                        <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Premium features</label>
                        <textarea rows={3} value={pricingForm.featuresPremium}
                          onChange={(e) => setPricingForm({ ...pricingForm, featuresPremium: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                      </div>
                    </div>
<button type="button" onClick={handleSavePricing} disabled={pricingSaving} className="px-8 py-3 rounded-xl text-white font-bold text-sm" style={{ background: pricingSaving ? '#7dd3fc' : 'linear-gradient(135deg,#0284c7,#0369a1)', cursor: pricingSaving ? 'not-allowed' : 'pointer', border: 'none' }}>
                        {pricingSaving ? 'Saving...' : 'Save Pricing'}
                      </button>
                    </div>
                  </div>
                </div>
              )}


              
              {/* PLATFORM MODULES ON/OFF */}
              {activePage === 'modules' && (
                <div className="max-w-3xl">
                  <div className="bg-white rounded-2xl border p-8 mb-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Platform Modules</h3>
                    <p className="text-sm mb-4" style={{ color: '#64748b' }}>
                      Turn modules <strong>OFF</strong> to hide them across <strong>every</strong> school (sidebar + API).
                      Schools will not see a lock icon — the module simply does not exist for them.
                      Enforcement is server-side (404); frontend hide is secondary.
                    </p>
                    <p className="text-sm mb-4 px-3 py-2 rounded-xl" style={{ background: '#fff7ed', color: '#9a3412', border: '1px solid #fed7aa' }}>
                      <strong>Plan-wise access</strong> (Starter / Standard / Premium) is controlled in code + Pricing / subscription plans — not this global switch.
                      This page is an emergency kill-switch for all schools. Per-plan feature matrix: Starter = core + fees + basic broadcast/chat (text only); Standard = exams, result card, date sheet, reports, AI drafts; Premium = full finance + payroll.
                    </p>
                    {moduleVisMsg && (
                      <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#f0f9ff', color: '#0369a1' }}>{moduleVisMsg}</div>
                    )}
                    <div className="space-y-3">
                      {(moduleVisList || []).map((m) => (
                        <div key={m.key} className="flex items-center justify-between gap-4 p-4 rounded-xl border" style={{ borderColor: '#e2e8f0' }}>
                          <div>
                            <div className="font-bold text-sm">{m.label}</div>
                            <div className="text-xs mt-0.5" style={{ color: '#64748b' }}>{m.description}</div>
                            <div className="text-[10px] mt-1 font-mono" style={{ color: '#94a3b8' }}>{m.key}</div>
                          </div>
                          <button
                            type="button"
                            disabled={moduleVisBusy}
                            onClick={() => togglePlatformModule(m.key, !m.enabled)}
                            className="px-4 py-2 rounded-xl text-xs font-bold shrink-0"
                            style={{
                              background: m.enabled ? '#ecfdf5' : '#fef2f2',
                              color: m.enabled ? '#059669' : '#dc2626',
                              border: m.enabled ? '1px solid #a7f3d0' : '1px solid #fecaca',
                            }}
                          >
                            {m.enabled ? 'ON — visible' : 'OFF — hidden'}
                          </button>
                        </div>
                      ))}
                      {!moduleVisList?.length && !moduleVisMsg && (
                        <p className="text-sm" style={{ color: '#64748b' }}>Loading…</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* PLAN ACCESS + GRACE PERIOD */}
              {activePage === 'plan-access' && (
                <div className="max-w-5xl space-y-6">
                  {/* Grace Period card — prominent */}
                  <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#fcd34d', background: 'linear-gradient(135deg, #fffbeb 0%, #ffffff 40%)' }}>
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center text-lg" style={{ background: '#fef3c7' }}>⏱️</div>
                      <div>
                        <h3 className="font-bold text-lg" style={{ fontFamily: 'Syne,sans-serif' }}>Grace Period</h3>
                        <p className="text-sm" style={{ color: '#92400e' }}>
                          After subscription expiry: soft-lock (read-only + payment allowed) → hard block → data purge.
                          Pending payments prevent data deletion until resolved.
                        </p>
                      </div>
                    </div>
                    {!planAccessForm ? (
                      <p className="text-sm text-slate-500">Loading…</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-xl p-4 bg-white border" style={{ borderColor: '#fde68a' }}>
                          <label className="block text-xs font-bold mb-1" style={{ color: '#b45309' }}>Soft-lock days</label>
                          <input type="number" min={0} max={90}
                            value={planAccessForm.graceDays}
                            onChange={(e) => setPlanAccessForm({ ...planAccessForm, graceDays: e.target.value })}
                            className="w-full px-3 py-2.5 rounded-xl border text-sm font-semibold" style={{ borderColor: '#fcd34d' }} />
                          <p className="text-xs mt-1" style={{ color: '#a8a29e' }}>School can view data and submit payment</p>
                        </div>
                        <div className="rounded-xl p-4 bg-white border" style={{ borderColor: '#fecaca' }}>
                          <label className="block text-xs font-bold mb-1" style={{ color: '#b91c1c' }}>Data purge day</label>
                          <input type="number" min={1} max={120}
                            value={planAccessForm.purgeDays}
                            onChange={(e) => setPlanAccessForm({ ...planAccessForm, purgeDays: e.target.value })}
                            className="w-full px-3 py-2.5 rounded-xl border text-sm font-semibold" style={{ borderColor: '#fca5a5' }} />
                          <p className="text-xs mt-1" style={{ color: '#a8a29e' }}>Must be greater than soft-lock (e.g. soft 3 → purge 4)</p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Feature matrix */}
                  <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Plan Access — modules</h3>
                    <p className="text-sm mb-4" style={{ color: '#64748b' }}>
                      Checked = available on that plan. You control every module per plan (including Starter) — tick/untick and Save.
                      Communication: <strong>chat</strong> = Messages tab, <strong>broadcast</strong> = Broadcast tab (independent).
                      AI quotas (Search / day, token bag, AI Actions generates) are set under <strong>AI Control</strong>.
                    </p>
                    {planAccessMsg && (
                      <div className="mb-4 text-sm px-3 py-2 rounded-xl" style={{ background: '#f0f9ff', color: '#0c4a6e' }}>{planAccessMsg}</div>
                    )}
                    {!planAccessForm ? (
                      <p className="text-sm text-slate-500">Loading…</p>
                    ) : (
                      <>
                        <div className="overflow-x-auto mb-4 rounded-xl border" style={{ borderColor: '#e2e8f0' }}>
                          <table className="w-full text-sm">
                            <thead>
                              <tr style={{ background: '#0c4a6e', color: '#fff' }}>
                                <th className="text-left px-4 py-3 rounded-tl-xl">Module</th>
                                <th className="text-center px-3 py-3">Starter</th>
                                <th className="text-center px-3 py-3">Standard</th>
                                <th className="text-center px-3 py-3 rounded-tr-xl">Premium</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(() => {
                                const LABELS = {
                                  core: 'Dashboard / Core',
                                  students: 'Students',
                                  teachers: 'Teachers',
                                  classes: 'Classes',
                                  attendance: 'Attendance',
                                  timetable: 'Timetable',
                                  basic_fees: 'Fees (basic)',
                                  documents: 'Documents',
                                  storage: 'Storage',
                                  assignments: 'Assignments',
                                  subjects: 'Subjects',
                                  academic_years: 'Academic Years',
                                  chat: 'SE Community — Messages (two-way)',
                                  broadcast: 'SE Community — Broadcast only',
                                  chat_attachments: 'Chat photos',
                                  chat_voice: 'Chat voice notes',
                                  chat_emoji: 'Chat emoji',
                                  digital_payment_verify: 'Digital fee payment verify',
                                  exams: 'Exams & Results',
                                  test_generator: 'Test Generator',
                                  date_sheet: 'Date Sheet',
                                  result_card: 'Result Card',
                                  reports: 'Reports',
                                  financial_basic: 'Financial Management',
                                  financial_full: 'Financial full / advanced',
                                  payroll: 'Payroll / Employees',
                                  advanced_reports: 'Advanced reports',
                                  ai_actions: 'AI Actions',
                                  ai_ask: 'Ask AI',
                                  ai_insights: 'AI Insights',
                                }
                                const order = [
                                  'core','students','teachers','classes','attendance','timetable','subjects','academic_years','assignments','basic_fees','documents','storage',
                                  'chat','broadcast','chat_emoji','chat_attachments','chat_voice',
                                  'exams','test_generator','date_sheet','result_card','reports','digital_payment_verify',
                                  'financial_basic','financial_full','payroll','advanced_reports',
                                  'ai_actions','ai_ask','ai_insights',
                                ]
                                const keys = [...order.filter((k) => planAccessForm.features?.[k]), ...Object.keys(planAccessForm.features || {}).filter((k) => !order.includes(k)).sort()]
                                return keys.map((feat, i) => (
                                  <tr key={feat} style={{ borderTop: '1px solid var(--app-border)', background: i % 2 ? 'var(--app-card-2)' : 'var(--app-card)' }}>
                                    <td className="px-4 py-2.5">
                                      <div className="font-medium text-slate-800">{LABELS[feat] || feat}</div>
                                      <div className="text-[10px] font-mono text-slate-400">{feat}</div>
                                    </td>
                                    {['starter', 'standard', 'premium'].map((pk) => (
                                      <td key={pk} className="text-center px-3 py-2.5">
                                        <input
                                          type="checkbox"
                                          className="w-4 h-4 accent-sky-600"
                                          checked={Boolean(planAccessForm.features?.[feat]?.[pk])}
                                          onChange={() => toggleFeaturePlan(feat, pk)}
                                        />
                                      </td>
                                    ))}
                                  </tr>
                                ))
                              })()}
                            </tbody>
                          </table>
                        </div>

                        <div className="rounded-xl border p-4 mb-4" style={{ borderColor: 'var(--app-border)', background: 'var(--app-card)' }}>
                          <h4 className="font-bold text-sm mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>Usage limits by plan</h4>
                          <p className="text-xs text-slate-500 mb-3">Empty or &quot;unlimited&quot; = no cap. Counts reset monthly (or per academic term for result cards). Enforced on the server — schools cannot bypass.</p>
                          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: 'var(--app-border)' }}>
                            <table className="w-full text-sm">
                              <thead>
                                <tr style={{ background: 'var(--app-card-2)' }}>
                                  <th className="text-left px-3 py-2 font-semibold">Metric</th>
                                  <th className="text-center px-2 py-2">Starter</th>
                                  <th className="text-center px-2 py-2">Standard</th>
                                  <th className="text-center px-2 py-2">Premium</th>
                                </tr>
                              </thead>
                              <tbody>
                                {[
                                  { key: 'test_generator_month', label: 'Test generator / month' },
                                  { key: 'result_card_term', label: 'Result cards / term (academic year)' },
                                  { key: 'date_sheet_month', label: 'Date sheets queued / month' },
                                ].map((row, i) => (
                                  <tr key={row.key} style={{ borderTop: '1px solid var(--app-border)', background: i % 2 ? 'var(--app-card-2)' : 'var(--app-card)' }}>
                                    <td className="px-3 py-2 font-medium">{row.label}</td>
                                    {['starter', 'standard', 'premium'].map((pk) => {
                                      const val = planAccessForm.planLimits?.[pk]?.[row.key]
                                      const display = val == null ? '' : String(val)
                                      return (
                                        <td key={pk} className="px-2 py-1.5 text-center">
                                          <input
                                            type="text"
                                            inputMode="numeric"
                                            placeholder="unlimited"
                                            className="w-24 px-2 py-1.5 rounded-lg border text-center text-sm"
                                            style={{ borderColor: 'var(--app-border, #e2e8f0)', background: 'var(--app-card, #ffffff)', color: 'var(--app-text, #0f172a)' }}
                                            value={display}
                                            onChange={(e) => {
                                              const raw = e.target.value.trim()
                                              const nextVal = raw === '' || raw.toLowerCase() === 'unlimited' ? null : (Number.isNaN(Number(raw)) ? raw : Number(raw))
                                              setPlanAccessForm((prev) => ({
                                                ...prev,
                                                planLimits: {
                                                  ...(prev.planLimits || {}),
                                                  [pk]: {
                                                    ...((prev.planLimits || {})[pk] || {}),
                                                    [row.key]: nextVal,
                                                  },
                                                },
                                              }))
                                            }}
                                          />
                                        </td>
                                      )
                                    })}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="rounded-xl border p-4 mb-4" style={{ borderColor: '#e2e8f0', background: 'var(--app-card-2)' }}>
                          <h4 className="font-bold text-sm mb-2">+ Add custom module</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <input placeholder="key e.g. library" value={newCustomModule.key}
                              onChange={(e) => setNewCustomModule({ ...newCustomModule, key: e.target.value })}
                              className="px-3 py-2 rounded-xl border text-sm font-mono" style={{ borderColor: '#e2e8f0' }} />
                            <input placeholder="Label" value={newCustomModule.label}
                              onChange={(e) => setNewCustomModule({ ...newCustomModule, label: e.target.value })}
                              className="px-3 py-2 rounded-xl border text-sm" style={{ borderColor: '#e2e8f0' }} />
                            <input placeholder="Path /library (optional)" value={newCustomModule.path}
                              onChange={(e) => setNewCustomModule({ ...newCustomModule, path: e.target.value })}
                              className="px-3 py-2 rounded-xl border text-sm" style={{ borderColor: '#e2e8f0' }} />
                            <button type="button" onClick={addCustomModule}
                              className="px-4 py-2 rounded-xl text-white text-sm font-bold" style={{ background: '#0284c7' }}>
                              + Add module
                            </button>
                          </div>
                        </div>

                        <button type="button" disabled={planAccessSaving} onClick={savePlanAccess}
                          className="px-6 py-3 rounded-xl text-white text-sm font-bold shadow-sm" style={{ background: '#0284c7' }}>
                          {planAccessSaving ? 'Saving…' : 'Save Plan Access & Grace'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* AI CONTROL */}
              {activePage === 'ai-control' && (
                <div className="max-w-3xl">
                  <div className="bg-white rounded-2xl border p-8 mb-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>AI Platform Control</h3>
                    <p className="text-sm mb-4" style={{ color: '#64748b' }}>
                      Add or remove models by Gateway id, set plan quotas, kill switch, and Ask AI web search.
                      The API key stays in Vercel env only (not stored in database).
                    </p>
                    <div className="flex flex-wrap gap-2 mb-4 text-xs font-semibold">
                      <span className="px-3 py-1 rounded-full" style={{ background: aiGatewayOk ? '#ecfdf5' : '#fef2f2', color: aiGatewayOk ? '#059669' : '#dc2626' }}>
                        Gateway key: {aiGatewayOk ? 'configured' : 'missing on server'}
                      </span>
                    </div>
                    {aiError && (
                      <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626' }}>{aiError}</div>
                    )}
                    {!aiForm ? (
                      <p className="text-sm" style={{ color: '#64748b' }}>Loading…</p>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-6 mb-6">
                          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
                            <input type="checkbox" checked={!!aiForm.killSwitch}
                              onChange={(e) => setAiForm({ ...aiForm, killSwitch: e.target.checked })} />
                            Emergency kill switch (pause all AI)
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-sm font-semibold">
                            <input type="checkbox" checked={!!aiForm.webSearchEnabled}
                              onChange={(e) => setAiForm({ ...aiForm, webSearchEnabled: e.target.checked })} />
                            Web search on Ask AI
                          </label>
                        </div>

                        <h4 className="font-bold text-sm mb-2">Preferred model ids</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                          {[
                            ['insightsModelId', 'Insights model'],
                            ['askModelId', 'Ask AI model'],
                            ['searchModelId', 'Web-answer model'],
                            ['searchFallbackModelId', 'Fallback model'],
                            ['generalModelId', 'General'],
                            ['erpModelId', 'ERP'],
                          ].map(([key, label]) => (
                            <div key={key}>
                              <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>{label}</label>
                              <input value={aiForm[key] || ''}
                                onChange={(e) => setAiForm({ ...aiForm, [key]: e.target.value })}
                                className="w-full px-3 py-2 rounded-xl border-2 text-sm outline-none font-mono"
                                style={{ borderColor: '#e2e8f0' }}
                                placeholder="provider/model-id" />
                            </div>
                          ))}
                        </div>

                        <h4 className="font-bold text-sm mb-2">Model catalog</h4>
                        <div className="space-y-2 mb-4">
                          {(aiForm.models || []).map((m) => (
                            <div key={m.id} className="flex flex-wrap items-center gap-2 p-3 rounded-xl border" style={{ borderColor: '#e2e8f0' }}>
                              <input type="checkbox" checked={m.enabled !== false}
                                onChange={(e) => {
                                  const models = aiForm.models.map((x) => x.id === m.id ? { ...x, enabled: e.target.checked } : x)
                                  setAiForm({ ...aiForm, models })
                                }} />
                              <span className="font-mono text-xs flex-1 break-all">{m.id}</span>
                              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: '#e0f2fe', color: '#0369a1' }}>{m.role}</span>
                              <button type="button" className="text-xs font-bold text-red-600" onClick={() => removeAiModel(m.id)}>Remove</button>
                            </div>
                          ))}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 mb-6">
                          <input value={newModelId} onChange={(e) => setNewModelId(e.target.value)}
                            placeholder="model id e.g. openai/gpt-4o-mini"
                            className="sm:col-span-2 px-3 py-2 rounded-xl border-2 text-sm font-mono outline-none" style={{ borderColor: '#e2e8f0' }} />
                          <input value={newModelLabel} onChange={(e) => setNewModelLabel(e.target.value)}
                            placeholder="Label"
                            className="px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }} />
                          <select value={newModelRole} onChange={(e) => setNewModelRole(e.target.value)}
                            className="px-3 py-2 rounded-xl border-2 text-sm outline-none" style={{ borderColor: '#e2e8f0' }}>
                            <option value="general">general</option>
                            <option value="erp">erp</option>
                            <option value="search">search</option>
                          </select>
                          <button type="button" onClick={addAiModel}
                            className="sm:col-span-4 px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#0284c7' }}>
                            + Add model
                          </button>
                        </div>

                        <h4 className="font-bold text-sm mb-2">Daily quotas by plan</h4>
                        <div className="overflow-x-auto mb-6">
                          <table className="w-full text-sm">
                            <thead>
                              <tr style={{ color: '#64748b' }}>
                                <th className="text-left py-2">Plan</th>
                                <th className="text-left py-2">Search / day</th>
                                <th className="text-left py-2">Token bag / day</th>
                                <th className="text-left py-2">AI Actions generates / day</th>
                              </tr>
                            </thead>
                            <tbody>
                              {['free_trial', 'starter', 'standard', 'premium'].map((plan) => (
                                <tr key={plan} style={{ borderTop: '1px solid #e2e8f0' }}>
                                  <td className="py-2 font-semibold capitalize">{plan.replace('_', ' ')}</td>
                                  {['dailySearchQuota', 'dailyTokenBag', 'dailyActionGenerates'].map((field) => (
                                    <td key={field} className="py-2">
                                      <input type="number" min="0"
                                        value={
                                          aiForm.planQuotas?.[plan]?.[field] != null && aiForm.planQuotas?.[plan]?.[field] !== ''
                                            ? aiForm.planQuotas[plan][field]
                                            : ''
                                        }
                                        onChange={(e) => setAiForm({
                                          ...aiForm,
                                          planQuotas: {
                                            ...aiForm.planQuotas,
                                            [plan]: {
                                              ...(aiForm.planQuotas?.[plan] || {}),
                                              [field]: e.target.value,
                                              ...(field === 'dailyAskQuota' ? { dailyAiQuota: e.target.value } : {}),
                                            },
                                          },
                                        })}
                                        className={(field === 'dailyTokenBag' || field === 'dailyActionGenerates') ? 'w-28 px-2 py-1 rounded-lg border text-sm' : 'w-24 px-2 py-1 rounded-lg border text-sm'}
                                        style={{ borderColor: '#e2e8f0' }}
                                        placeholder={field === 'dailyTokenBag' ? 'e.g. 10000' : field === 'dailyActionGenerates' ? 'e.g. 12' : ''}
                                      />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="rounded-xl p-4 mb-4 text-sm" style={{ background: '#f0f9ff', border: '1px solid #bae6fd', color: '#0c4a6e' }}>
                          <strong>All schools (by plan):</strong> Save AI settings — Trial / Starter / Standard / Premium defaults apply to every school on that plan.
                          <br />
                          <strong>Per-school:</strong> All Schools → AI Limits. Use clear below if overrides are stuck.
                        </div>
                        <div className="flex flex-wrap gap-3 items-center">
                        <button type="button" disabled={aiSaving} onClick={handleSaveAiConfig}
                          className="px-6 py-3 rounded-xl text-sm font-bold text-white"
                          style={{ background: aiSaving ? '#7dd3fc' : '#0284c7' }}>
                          {aiSaving ? 'Saving…' : 'Save AI settings'}
                        </button>
                        <button type="button" disabled={aiClearOverridesBusy} onClick={clearAllAiOverrides}
                          className="px-6 py-3 rounded-xl text-sm font-bold"
                          style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d' }}>
                          {aiClearOverridesBusy ? 'Clearing…' : 'Apply plan table to ALL schools'}
                        </button>
                        </div>
                        <p className="text-xs mt-2" style={{ color: '#64748b' }}>
                          “Apply plan table to ALL schools” removes every per-school AI override. Limits then come only from the table + each school’s plan.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* SECURITY / CHANGE PASSWORD */}

              {activePage === 'storage' && (
                <div className="space-y-6">
                  <div className="bg-white rounded-2xl border p-6" style={{ borderColor: '#e2e8f0' }}>
                    <h3 className="font-bold text-base mb-1">Platform Storage</h3>
                    <p className="text-xs mb-5" style={{ color: '#94a3b8' }}>
                      Set a base (included) quota for <strong>all schools</strong> in one click.
                      Per-school fine-tuning stays on <button type="button" className="underline font-semibold" style={{ color: '#0284c7' }} onClick={() => setActivePage('schools')}>All Schools → Storage</button>.
                      Model is additive: Total = Included + Add-on.
                    </p>

                    {platformStorage && (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                        <div className="rounded-xl p-3" style={{ background: 'var(--app-card-2)', border: '1px solid #e2e8f0' }}>
                          <div className="text-xs text-slate-500">Schools</div>
                          <div className="text-xl font-bold">{platformStorage.schoolCount}</div>
                        </div>
                        <div className="rounded-xl p-3" style={{ background: 'var(--app-card-2)', border: '1px solid #e2e8f0' }}>
                          <div className="text-xs text-slate-500">Total used</div>
                          <div className="text-xl font-bold">{fmtMb(platformStorage.totalUsedBytes)} MB</div>
                        </div>
                        <div className="rounded-xl p-3" style={{ background: 'var(--app-card-2)', border: '1px solid #e2e8f0' }}>
                          <div className="text-xs text-slate-500">Total allocated</div>
                          <div className="text-xl font-bold">{fmtMb(platformStorage.totalQuotaBytes)} MB</div>
                        </div>
                        <div className="rounded-xl p-3" style={{ background: 'var(--app-card-2)', border: '1px solid #e2e8f0' }}>
                          <div className="text-xs text-slate-500">Near full (≥80%)</div>
                          <div className="text-xl font-bold" style={{ color: platformStorage.nearFullCount ? '#d97706' : '#0f172a' }}>{platformStorage.nearFullCount}</div>
                        </div>
                      </div>
                    )}

                    <div className="rounded-2xl p-5 mb-4" style={{ background: 'var(--app-card-2)', border: '1px solid var(--app-border)' }}>
                      <h4 className="font-bold text-sm mb-3">Bulk set — all schools</h4>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Included MB (base for every school)</label>
                      <input
                        type="number"
                        min={0}
                        value={bulkIncludedMb}
                        onChange={(e) => setBulkIncludedMb(e.target.value)}
                        className="w-full max-w-xs mb-3 px-3 py-2 rounded-xl border text-sm"
                        style={{ borderColor: 'var(--app-border)', background: 'var(--app-input-bg)', color: 'var(--app-text)' }}
                      />
                      <label className="flex items-center gap-2 text-sm mb-4 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={bulkResetAddon}
                          onChange={(e) => setBulkResetAddon(e.target.checked)}
                        />
                        <span>Also reset every school&apos;s <strong>add-on to 0</strong> (only check if you really want that)</span>
                      </label>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={bulkApplyStorage}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold text-white"
                        style={{ background: '#0284c7' }}
                      >
                        {bulkBusy ? 'Applying…' : 'Apply to all schools'}
                      </button>
                      {bulkMsg && (
                        <p className="text-xs mt-3 font-semibold" style={{ color: bulkMsg.toLowerCase().includes('fail') || bulkMsg.toLowerCase().includes('could') ? '#b91c1c' : '#059669' }}>
                          {bulkMsg}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: '#e2e8f0' }}>
                    <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: '#e2e8f0' }}>
                      <h3 className="font-bold text-base">All schools — storage snapshot</h3>
                      <button type="button" onClick={fetchPlatformStorage} className="text-xs font-bold" style={{ color: '#0284c7' }}>Refresh</button>
                    </div>
                    {!platformStorage ? (
                      <p className="p-8 text-slate-400 text-center">Loading…</p>
                    ) : platformStorage.schools?.length === 0 ? (
                      <p className="p-8 text-slate-400 text-center">No schools yet</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-sm">
                          <thead>
                            <tr style={{ background: 'var(--app-card-2)' }}>
                              {['School', 'Used', 'Included', 'Add-on', 'Total', '%', ''].map((h) => (
                                <th key={h} className="text-left px-4 py-3 text-xs font-bold uppercase" style={{ color: '#94a3b8', borderBottom: '1px solid #e2e8f0' }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {platformStorage.schools.map((row) => (
                              <tr key={row._id} className="hover:bg-slate-50">
                                <td className="px-4 py-3 font-semibold" style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  {row.schoolName}
                                  <div className="text-xs font-normal text-slate-400">{row.city || '—'}</div>
                                </td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>{fmtMb(row.usedBytes)} MB</td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>{fmtMb(row.includedBytes)} MB</td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>{fmtMb(row.addonBytes)} MB</td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>{fmtMb(row.quotaBytes)} MB</td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9', color: row.usedPercent >= 80 ? '#d97706' : undefined }}>{row.usedPercent}%</td>
                                <td className="px-4 py-3" style={{ borderBottom: '1px solid #f1f5f9' }}>
                                  <button
                                    type="button"
                                    className="text-xs font-bold px-3 py-1.5 rounded-lg"
                                    style={{ background: '#e0f2fe', color: '#0369a1' }}
                                    onClick={() => openStorageModal({
                                      _id: row._id,
                                      schoolName: row.schoolName,
                                      storageIncludedBytes: row.includedBytes,
                                      storageAddonBytes: row.addonBytes,
                                    })}
                                  >
                                    Edit
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activePage === 'security' && (
                <div className="max-w-xl">
                <div className="mb-6">
                  <ThemeAppearanceCard />
                </div>

                  <div
                    className="bg-white rounded-2xl border p-8 mb-6"
                    style={{ borderColor: '#e2e8f0' }}
                  >
                    <h3
                      className="font-bold text-lg mb-2"
                      style={{ fontFamily: 'Syne,sans-serif' }}
                    >
                      Account Email
                    </h3>
                    <p className="text-sm mb-5" style={{ color: '#64748b' }}>
                      Current login email: <strong>{ceoEmail || '—'}</strong>
                    </p>
                    {emailError && (
                      <div className="mb-4 px-4 py-3 rounded-xl text-sm font-semibold" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>
                        {emailError}
                      </div>
                    )}
                    <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px', height: 0, overflow: 'hidden' }}>
                      <input type="text" name="ceo_user_trap" tabIndex={-1} defaultValue="" autoComplete="username" />
                      <input type="password" name="ceo_pass_trap" tabIndex={-1} defaultValue="" autoComplete="current-password" />
                    </div>
                    <div className="mb-4">
                      <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>New Email</label>
                      <input
                        type="text"
                        inputMode="email"
                        value={newCeoEmail}
                        onChange={(e) => setNewCeoEmail(e.target.value)}
                        className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none"
                        style={{ borderColor: '#e2e8f0' }}
                        placeholder="ceo@yourdomain.com"
                        autoComplete="off"
                        name="ceo_new_email_nofill"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        readOnly
                        onFocus={(e) => e.target.removeAttribute('readOnly')}
                      />
                    </div>
                    <div className="mb-5">
                      <label className="text-xs font-semibold mb-1 block" style={{ color: '#475569' }}>Current Password (confirm)</label>
                      <div className="relative">
                        <input
                          type={showEmailPassword ? 'text' : 'password'}
                          value={emailPassword}
                          onChange={(e) => setEmailPassword(e.target.value)}
                          autoComplete="new-password"
                          name="ceo_email_pw_nofill"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          readOnly
                          onFocus={(e) => e.target.removeAttribute('readOnly')}
                          className="w-full px-4 py-3 pr-12 rounded-xl border-2 text-sm outline-none"
                          style={{ borderColor: '#e2e8f0' }}
                          placeholder="Enter current password"
                        />
                        <button
                          type="button"
                          aria-label={showEmailPassword ? 'Hide password' : 'Show password'}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowEmailPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg"
                          style={{ color: '#64748b', background: 'transparent', border: 'none', cursor: 'pointer' }}
                        >
                          {showEmailPassword ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20" /><path d="M6.7 6.7C4.9 8 3.5 9.8 2.5 12c2.1 4.5 6 7 9.5 7 1.5 0 2.9-.4 4.2-1.1" /><path d="M10.6 5.1C11.1 5 11.5 5 12 5c3.5 0 7.4 2.5 9.5 7-.6 1.3-1.4 2.4-2.3 3.4" /><path d="M9.9 9.9a3 3 0 004.2 4.2" /></svg>
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                          )}
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCeoEmailChange}
                      disabled={emailSaving}
                      className="px-8 py-3 rounded-xl text-white font-bold text-sm"
                      style={{ background: emailSaving ? '#f87171' : 'linear-gradient(135deg,#ef4444,#dc2626)', cursor: emailSaving ? 'not-allowed' : 'pointer' }}
                    >
                      {emailSaving ? 'Updating...' : 'Update Email'}
                    </button>
                  </div>

                  <div
                    className="bg-white rounded-2xl border p-8"
                    style={{ borderColor: '#e2e8f0' }}
                  >
                    <h3
                      className="font-bold text-lg mb-2"
                      style={{ fontFamily: 'Syne,sans-serif' }}
                    >
                      Change CEO Password
                    </h3>

                    <p
                      className="text-sm mb-6"
                      style={{ color: '#64748b' }}
                    >
                      Update your CEO account password. Minimum 12 characters.
                      You will stay logged in after changing.
                    </p>

                    {passwordError && (
                      <div
                        className="mb-5 px-4 py-3 rounded-xl text-sm font-semibold"
                        style={{
                          background: '#fef2f2',
                          color: '#dc2626',
                          border: '1px solid #fecaca',
                        }}
                      >
                        {passwordError}
                      </div>
                    )}

                    <div className="mb-5">
                      <label
                        className="text-xs font-semibold mb-1 block"
                        style={{ color: '#475569' }}
                      >
                        Current Password
                      </label>
                      <div className="relative">
                        <input
                          type={showCurrentPassword ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          autoComplete="new-password"
                          name="ceo_cur_pw_nofill"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          readOnly
                          onFocus={(e) => e.target.removeAttribute('readOnly')}
                          placeholder="Enter current password"
                          id="ceo-security-current-password"
                          data-form-type="other"
                          className="w-full px-4 py-3 pr-12 rounded-xl border-2 text-sm outline-none focus:border-red-500 transition-all"
                          style={{ borderColor: '#e2e8f0' }}
                        />
                        <button
                          type="button"
                          aria-label={
                            showCurrentPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowCurrentPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg transition-all"
                          style={{
                            color: '#64748b',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {showCurrentPassword ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20" /><path d="M6.7 6.7C4.9 8 3.5 9.8 2.5 12c2.1 4.5 6 7 9.5 7 1.5 0 2.9-.4 4.2-1.1" /><path d="M10.6 5.1C11.1 5 11.5 5 12 5c3.5 0 7.4 2.5 9.5 7-.6 1.3-1.4 2.4-2.3 3.4" /><path d="M9.9 9.9a3 3 0 004.2 4.2" /></svg>
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mb-5">
                      <label
                        className="text-xs font-semibold mb-1 block"
                        style={{ color: '#475569' }}
                      >
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          autoComplete="new-password"
                          name="ceo_new_pw_nofill"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          readOnly
                          onFocus={(e) => e.target.removeAttribute('readOnly')}
                          placeholder="At least 12 characters"
                          id="ceo-security-new-password"
                          data-form-type="other"
                          className="w-full px-4 py-3 pr-12 rounded-xl border-2 text-sm outline-none focus:border-red-500 transition-all"
                          style={{ borderColor: '#e2e8f0' }}
                        />
                        <button
                          type="button"
                          aria-label={
                            showNewPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowNewPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg transition-all"
                          style={{
                            color: '#64748b',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {showNewPassword ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20" /><path d="M6.7 6.7C4.9 8 3.5 9.8 2.5 12c2.1 4.5 6 7 9.5 7 1.5 0 2.9-.4 4.2-1.1" /><path d="M10.6 5.1C11.1 5 11.5 5 12 5c3.5 0 7.4 2.5 9.5 7-.6 1.3-1.4 2.4-2.3 3.4" /><path d="M9.9 9.9a3 3 0 004.2 4.2" /></svg>
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mb-6">
                      <label
                        className="text-xs font-semibold mb-1 block"
                        style={{ color: '#475569' }}
                      >
                        Confirm New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          autoComplete="new-password"
                          name="ceo_confirm_pw_nofill"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          readOnly
                          onFocus={(e) => e.target.removeAttribute('readOnly')}
                          placeholder="Re-enter new password"
                          id="ceo-security-confirm-password"
                          data-form-type="other"
                          className="w-full px-4 py-3 pr-12 rounded-xl border-2 text-sm outline-none focus:border-red-500 transition-all"
                          style={{ borderColor: '#e2e8f0' }}
                        />
                        <button
                          type="button"
                          aria-label={
                            showConfirmPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => setShowConfirmPassword((p) => !p)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center w-8 h-8 rounded-lg transition-all"
                          style={{
                            color: '#64748b',
                            background: 'transparent',
                            border: 'none',
                            cursor: 'pointer',
                          }}
                        >
                          {showConfirmPassword ? (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 2l20 20" /><path d="M6.7 6.7C4.9 8 3.5 9.8 2.5 12c2.1 4.5 6 7 9.5 7 1.5 0 2.9-.4 4.2-1.1" /><path d="M10.6 5.1C11.1 5 11.5 5 12 5c3.5 0 7.4 2.5 9.5 7-.6 1.3-1.4 2.4-2.3 3.4" /><path d="M9.9 9.9a3 3 0 004.2 4.2" /></svg>
                          ) : (
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCeoPasswordChange}
                      disabled={passwordSaving}
                      className="px-8 py-3 rounded-xl text-white font-bold text-sm transition-all"
                      style={{
                        background: passwordSaving ? '#f87171' : 'linear-gradient(135deg,#ef4444,#dc2626)',
                        cursor: passwordSaving ? 'not-allowed' : 'pointer',
                      }}
                    >
                      {passwordSaving ? 'Updating...' : 'Change Password ✓'}
                    </button>
                  </div>

                  <div
                    className="mt-4 px-4 py-3 rounded-xl text-xs"
                    style={{
                      background: '#fff7ed',
                      color: '#9a3412',
                      border: '1px solid #fed7aa',
                    }}
                  >
                    <strong>Note:</strong> Keep your email and password private. After changing email, use the new email on next login.
                  </div>
                </div>
              )}

            </>
          )}

          {/* EXTEND PLAN MODAL */}
          
          {aiQuotaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.45)' }}>
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h3 className="font-bold text-lg mb-1">AI limits — {aiQuotaModal.schoolName}</h3>
            <p className="text-xs text-slate-500 mb-3">Per-school override (this school only).</p>
            {aiQuotaMsg && <p className="text-xs mb-2" style={{ color: '#0369a1' }}>{aiQuotaMsg}</p>}
            {[
              ['dailySearchQuota', 'Web search / day'],
              ['dailyTokenBag', 'Token bag / day'],
            ].map(([f, lab]) => (
              <div key={f} className="mb-3">
                <label className="text-xs font-bold text-slate-500 block mb-1">{lab}</label>
                <input type="number" min="0" value={aiQuotaForm[f]}
                  onChange={(e) => setAiQuotaForm({ ...aiQuotaForm, [f]: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm" style={{ borderColor: '#e2e8f0' }} />
              </div>
            ))}
            <div className="flex flex-wrap gap-2 justify-end mt-4">
              <button type="button" onClick={() => setAiQuotaModal(null)} className="px-4 py-2 rounded-xl text-sm font-bold" style={{ background: '#f1f5f9' }}>Close</button>
              <button type="button" disabled={aiQuotaBusy} onClick={clearOneSchoolAiOverride} className="px-4 py-2 rounded-xl text-sm font-bold" style={{ background: '#fef3c7', color: '#92400e' }}>Clear override (use plan)</button>
              <button type="button" disabled={aiQuotaBusy} onClick={saveAiQuotaModal} className="px-4 py-2 rounded-xl text-sm font-bold text-white" style={{ background: '#7c3aed' }}>{aiQuotaBusy ? 'Saving…' : 'Save override'}</button>
            </div>
          </div>
        </div>
      )}
      {storageModal && (
            <div
              className="fixed inset-0 z-[90] flex items-center justify-center p-4"
              style={{ background: 'rgba(15,23,42,0.45)' }}
              onClick={() => !storageBusy && setStorageModal(null)}
            >
              <div
                className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="font-bold text-lg mb-1" style={{ fontFamily: 'Syne,sans-serif' }}>
                  Storage — {storageModal.schoolName}
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Additive model: Total = Included + Add-on. Buying/granting more never wipes remaining included space.
                </p>

                {storageLive && (
                  <div className="rounded-xl p-3 mb-4 text-sm" style={{ background: 'var(--app-card-2)', border: '1px solid #e2e8f0' }}>
                    <div className="flex justify-between mb-1"><span className="text-slate-500">Used (live)</span><strong>{fmtMb(storageLive.usedBytes)} MB</strong></div>
                    <div className="flex justify-between mb-1"><span className="text-slate-500">Included</span><strong>{fmtMb(storageLive.includedBytes)} MB</strong></div>
                    <div className="flex justify-between mb-1"><span className="text-slate-500">Add-on</span><strong>{fmtMb(storageLive.addonBytes)} MB</strong></div>
                    <div className="flex justify-between mb-1"><span className="text-slate-500">Total quota</span><strong>{fmtMb(storageLive.quotaBytes)} MB</strong></div>
                    <div className="flex justify-between"><span className="text-slate-500">Remaining</span><strong style={{ color: '#0284c7' }}>{fmtMb(storageLive.remainingBytes)} MB</strong></div>
                    {storageLive.fileCount != null && (
                      <div className="text-xs text-slate-400 mt-2">{storageLive.fileCount} tracked file(s)</div>
                    )}
                  </div>
                )}

                <label className="block text-xs font-bold text-slate-500 mb-1">Included MB (base grant)</label>
                <input
                  type="number"
                  min={0}
                  value={storageForm.includedMb}
                  onChange={(e) => setStorageForm((f) => ({ ...f, includedMb: e.target.value }))}
                  className="w-full mb-3 px-3 py-2 rounded-xl border text-sm"
                  style={{ borderColor: '#e2e8f0' }}
                />
                <label className="block text-xs font-bold text-slate-500 mb-1">Add-on MB (purchased / granted total)</label>
                <input
                  type="number"
                  min={0}
                  value={storageForm.addonMb}
                  onChange={(e) => setStorageForm((f) => ({ ...f, addonMb: e.target.value }))}
                  className="w-full mb-3 px-3 py-2 rounded-xl border text-sm"
                  style={{ borderColor: '#e2e8f0' }}
                />

                {storageMsg && (
                  <p className="text-xs mb-3 font-semibold" style={{ color: storageMsg.toLowerCase().includes('fail') || storageMsg.toLowerCase().includes('could') ? '#b91c1c' : '#059669' }}>
                    {storageMsg}
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={storageBusy}
                    onClick={saveStorageQuota}
                    className="flex-1 px-4 py-2.5 rounded-xl text-sm font-bold text-white"
                    style={{ background: '#0284c7' }}
                  >
                    {storageBusy ? 'Saving…' : 'Save quota'}
                  </button>
                  <button
                    type="button"
                    disabled={storageBusy}
                    onClick={grantStorageAddon}
                    className="px-4 py-2.5 rounded-xl text-sm font-bold"
                    style={{ background: '#e0f2fe', color: '#0369a1' }}
                  >
                    + Grant add-on
                  </button>
                  <button
                    type="button"
                    disabled={storageBusy}
                    onClick={() => setStorageModal(null)}
                    className="px-4 py-2.5 rounded-xl text-sm font-bold text-slate-600"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {extendModal && (
            <div
              className="fixed inset-0 flex items-center justify-center z-50"
              style={{
                background:
                  'rgba(0,0,0,0.5)',
                backdropFilter:
                  'blur(4px)'
              }}
            >

              <div className="bg-white rounded-2xl p-8 w-full max-w-md shadow-2xl">

                <h3
                  className="font-bold text-xl mb-2"
                  style={{
                    fontFamily:
                      'Syne,sans-serif'
                  }}
                >
                  📅 Extend Plan
                </h3>

                <p
                  className="text-sm mb-6"
                  style={{
                    color: '#64748b'
                  }}
                >
                  {extendModal.schoolName}
                </p>

                <div className="flex flex-col gap-4">

                  <div>

                    <label
                      className="text-xs font-semibold mb-1 block"
                      style={{
                        color: '#475569'
                      }}
                    >
                      Number of Days
                    </label>

                    <input
                      type="number"
                      min="1"
                      value={extendDays}
                      onChange={e =>
                        setExtendDays(
                          e.target.value
                        )
                      }
                      className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none"
                      style={{
                        borderColor: '#e2e8f0'
                      }}
                    />

                    <div className="flex gap-2 mt-2">

                      {[7, 30, 90, 365].map(d => (
                        <button
                          key={d}
                          onClick={() =>
                            setExtendDays(d)
                          }
                          className="px-3 py-1 rounded-lg text-xs font-bold"
                          style={{
                            background:
                              '#f1f5f9',
                            color:
                              '#475569'
                          }}
                        >
                          {d} days
                        </button>
                      ))}

                    </div>

                  </div>

                  <div>

                    <label
                      className="text-xs font-semibold mb-1 block"
                      style={{
                        color: '#475569'
                      }}
                    >
                      Plan Type
                    </label>

                    <select
                      value={extendPlan}
                      onChange={e =>
                        setExtendPlan(
                          e.target.value
                        )
                      }
                      className="w-full px-4 py-3 rounded-xl border-2 text-sm outline-none"
                      style={{
                        borderColor: '#e2e8f0'
                      }}
                    >
                      <option value="free_trial">Free Trial</option>
                      <option value="starter">Starter</option>
                      <option value="standard">Standard</option>
                      <option value="premium">Premium</option>
                    </select>

                  </div>

                </div>

                <div className="flex gap-3 mt-6">

                  <button
                    onClick={() =>
                      setExtendModal(null)
                    }
                    className="flex-1 py-3 rounded-xl text-sm font-semibold"
                    style={{
                      border:
                        '1.5px solid #e2e8f0',
                      color: '#475569'
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    onClick={handleExtend}
                    className="flex-1 py-3 rounded-xl text-white text-sm font-bold"
                    style={{
                      background: '#0284c7'
                    }}
                  >
                    Update Plan
                  </button>

                </div>

              </div>
            </div>
          )}

          {/* Payment screenshot lightbox */}
          {proofPreview && (
            <div
              className="fixed inset-0 z-[200] flex items-center justify-center p-4"
              style={{ background: 'rgba(15,23,42,0.85)' }}
              onClick={() => setProofPreview(null)}
              role="dialog"
              aria-modal="true"
            >
              <div
                className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-auto p-4 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="font-bold text-sm">{proofPreview.school || 'Payment proof'}</div>
                    <div className="text-xs font-mono mt-0.5" style={{ color: '#64748b' }}>Txn: {proofPreview.txn}</div>
                  </div>
                  <button type="button" onClick={() => setProofPreview(null)} className="px-3 py-1.5 rounded-lg text-xs font-bold" style={{ background: '#f1f5f9', color: '#475569' }}>Close</button>
                </div>
                <img src={proofPreview.src} alt="Payment screenshot" className="w-full rounded-xl border" style={{ borderColor: '#e2e8f0' }} />
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
