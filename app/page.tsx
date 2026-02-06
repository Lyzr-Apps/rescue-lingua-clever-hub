'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Loader2, MapPin, Globe, Send, Trash2, AlertTriangle, CheckCircle, Clock, Phone, Navigation, Home, FileText, Settings as SettingsIcon } from 'lucide-react'

// Agent IDs
const AGENT_IDS = {
  TRIAGE_MANAGER: '698586d5c613a65b3c4193ed',
  HEALTH_ADVISOR: '6985868c07ec48e3dc90a16b',
  VET_LOCATOR: '698586a36417bacaca9cf903',
  EMERGENCY_DISPATCHER: '698586ba1caa4e686dd66dc6'
}

// TypeScript Interfaces based on actual response data
interface TriageResponse {
  severity: string
  status: string
  timestamp: string
  caseId: string
  animalType: string
  location: string
  nextSteps: string
}

interface HealthAdvisorResponse {
  recommendations: string[]
  homeCareTips: string[]
  preventiveAdvice: string
  followUpNeeded: boolean
}

interface VetInfo {
  name: string
  address: string
  phone: string
  distance: string
  availability: string
}

interface VetLocatorResponse {
  vets: VetInfo[]
  appointmentSuggestions: string
}

interface DispatcherResponse {
  dispatchStatus: string
  rescueServiceCalled: string
  criticalCareInstructions: string[]
  estimatedArrival: string
}

interface CaseData {
  id: string
  animalType: string
  severity: string
  status: string
  timestamp: string
  location: string
  description: string
  response?: TriageResponse | HealthAdvisorResponse | VetLocatorResponse | DispatcherResponse
  language: string
}

// Supported Languages
const LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'zh', name: 'Chinese' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
  { code: 'ru', name: 'Russian' }
]

export default function Home() {
  const [activeTab, setActiveTab] = useState<'emergency' | 'dashboard' | 'settings'>('emergency')

  // Emergency Chat State
  const [language, setLanguage] = useState('en')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(false)
  const [currentCase, setCurrentCase] = useState<CaseData | null>(null)
  const [chatHistory, setChatHistory] = useState<Array<{ type: 'user' | 'system', message: string, timestamp: string }>>([])

  // Dashboard State
  const [cases, setCases] = useState<CaseData[]>([])
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [expandedCase, setExpandedCase] = useState<string | null>(null)

  // Settings State
  const [defaultLanguage, setDefaultLanguage] = useState('en')
  const [savedLocations, setSavedLocations] = useState<string[]>([])
  const [autoDetectLocation, setAutoDetectLocation] = useState(true)
  const [smsEnabled, setSmsEnabled] = useState(true)
  const [emailEnabled, setEmailEnabled] = useState(true)
  const [emergencyContacts, setEmergencyContacts] = useState<Array<{ name: string, phone: string, region: string }>>([
    { name: 'San Francisco Emergency Vet', phone: '(415) 555-0100', region: 'Bay Area' },
    { name: 'LA Animal Rescue', phone: '(213) 555-0200', region: 'Los Angeles' },
    { name: 'Austin Emergency Services', phone: '(512) 555-0300', region: 'Texas' }
  ])

  // Load cases from localStorage on mount
  useEffect(() => {
    const savedCases = localStorage.getItem('animalRescueCases')
    if (savedCases) {
      setCases(JSON.parse(savedCases))
    }

    const savedSettings = localStorage.getItem('animalRescueSettings')
    if (savedSettings) {
      const settings = JSON.parse(savedSettings)
      setDefaultLanguage(settings.defaultLanguage || 'en')
      setSavedLocations(settings.savedLocations || [])
      setAutoDetectLocation(settings.autoDetectLocation ?? true)
      setSmsEnabled(settings.smsEnabled ?? true)
      setEmailEnabled(settings.emailEnabled ?? true)
    }
  }, [])

  // Save cases to localStorage whenever they change
  useEffect(() => {
    if (cases.length > 0) {
      localStorage.setItem('animalRescueCases', JSON.stringify(cases))
    }
  }, [cases])

  // Auto-detect location
  const handleAutoDetect = () => {
    if (navigator.geolocation) {
      setLoading(true)
      navigator.geolocation.getCurrentPosition(
        (position) => {
          // Simulated reverse geocoding - in production use a real API
          setLocation(`Lat: ${position.coords.latitude.toFixed(4)}, Lng: ${position.coords.longitude.toFixed(4)}`)
          setLoading(false)
          setChatHistory(prev => [...prev, {
            type: 'system',
            message: 'Location detected successfully',
            timestamp: new Date().toISOString()
          }])
        },
        (error) => {
          setLoading(false)
          setChatHistory(prev => [...prev, {
            type: 'system',
            message: 'Unable to detect location. Please enter manually.',
            timestamp: new Date().toISOString()
          }])
        }
      )
    }
  }

  // Submit Emergency
  const handleSubmitEmergency = async () => {
    if (!description.trim() || !location.trim()) {
      setChatHistory(prev => [...prev, {
        type: 'system',
        message: 'Please provide both description and location',
        timestamp: new Date().toISOString()
      }])
      return
    }

    setLoading(true)

    // Add user message to chat
    setChatHistory(prev => [...prev, {
      type: 'user',
      message: description,
      timestamp: new Date().toISOString()
    }])

    try {
      // Call Triage Manager
      const message = `Emergency: ${description}. Location: ${location}. Language: ${LANGUAGES.find(l => l.code === language)?.name || 'English'}`
      const result = await callAIAgent(message, AGENT_IDS.TRIAGE_MANAGER)

      if (result.success && result.response.status === 'success') {
        const triageData = result.response.result as TriageResponse

        // Create case
        const newCase: CaseData = {
          id: triageData.caseId || `case-${Date.now()}`,
          animalType: triageData.animalType || 'Unknown',
          severity: triageData.severity || 'Unknown',
          status: triageData.status || 'Pending',
          timestamp: triageData.timestamp || new Date().toISOString(),
          location: triageData.location || location,
          description: description,
          response: triageData,
          language: language
        }

        setCurrentCase(newCase)
        setCases(prev => [newCase, ...prev])

        // Add system response to chat
        setChatHistory(prev => [...prev, {
          type: 'system',
          message: `Case ${triageData.severity} - ${triageData.status}`,
          timestamp: new Date().toISOString()
        }])

        // Route to appropriate sub-agent based on severity
        if (triageData.severity === 'Case 1') {
          // Call Health Advisor for minor cases
          const healthResult = await callAIAgent(description, AGENT_IDS.HEALTH_ADVISOR)
          if (healthResult.success && healthResult.response.status === 'success') {
            newCase.response = {
              ...triageData,
              ...(healthResult.response.result as HealthAdvisorResponse)
            }
            setCurrentCase({ ...newCase })
          }
        } else if (triageData.severity === 'Case 2') {
          // Call Vet Locator for moderate cases
          const vetResult = await callAIAgent(`Find vets near ${location}`, AGENT_IDS.VET_LOCATOR)
          if (vetResult.success && vetResult.response.status === 'success') {
            newCase.response = {
              ...triageData,
              ...(vetResult.response.result as VetLocatorResponse)
            }
            setCurrentCase({ ...newCase })
          }
        } else if (triageData.severity === 'Case 3') {
          // Call Emergency Dispatcher for critical cases
          const dispatchResult = await callAIAgent(`Emergency dispatch needed at ${location}`, AGENT_IDS.EMERGENCY_DISPATCHER)
          if (dispatchResult.success && dispatchResult.response.status === 'success') {
            newCase.response = {
              ...triageData,
              ...(dispatchResult.response.result as DispatcherResponse)
            }
            setCurrentCase({ ...newCase })
          }
        }
      } else {
        setChatHistory(prev => [...prev, {
          type: 'system',
          message: 'Error processing emergency. Please try again.',
          timestamp: new Date().toISOString()
        }])
      }
    } catch (error) {
      setChatHistory(prev => [...prev, {
        type: 'system',
        message: 'Network error. Please check your connection.',
        timestamp: new Date().toISOString()
      }])
    } finally {
      setLoading(false)
    }
  }

  // Clear form
  const handleClear = () => {
    setDescription('')
    setLocation('')
    setCurrentCase(null)
    setChatHistory([])
  }

  // Get severity badge styling
  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'Case 1':
        return { bg: 'bg-green-500', text: 'text-white', label: 'Minor' }
      case 'Case 2':
        return { bg: 'bg-amber-500', text: 'text-white', label: 'Moderate' }
      case 'Case 3':
        return { bg: 'bg-red-600', text: 'text-white', label: 'Critical' }
      default:
        return { bg: 'bg-gray-500', text: 'text-white', label: 'Unknown' }
    }
  }

  // Render response card based on severity
  const renderResponseCard = (caseData: CaseData) => {
    if (!caseData.response) return null

    const response = caseData.response as any
    const badge = getSeverityBadge(caseData.severity)

    return (
      <Card className="mt-4 border-2 border-blue-200">
        <CardHeader className="bg-blue-50">
          <CardTitle className="flex items-center justify-between">
            <span>Emergency Response</span>
            <span className={`px-3 py-1 rounded-full text-sm font-semibold ${badge.bg} ${badge.text}`}>
              {badge.label}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600">Case ID: {caseData.id}</p>
              <p className="text-sm text-gray-600">Animal: {caseData.animalType}</p>
              <p className="text-sm text-gray-600">Location: {caseData.location}</p>
            </div>

            {response.status && (
              <div className="p-3 bg-yellow-50 border-l-4 border-yellow-400 rounded">
                <p className="font-semibold text-yellow-900">Status Update:</p>
                <p className="text-yellow-800">{response.status}</p>
              </div>
            )}

            {/* Case 1: Home Care Recommendations */}
            {response.recommendations && (
              <div className="space-y-3">
                <div>
                  <h4 className="font-semibold text-green-900 mb-2">Recommendations:</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {response.recommendations.map((rec: string, idx: number) => (
                      <li key={idx} className="text-gray-700">{rec}</li>
                    ))}
                  </ul>
                </div>
                {response.homeCareTips && (
                  <div>
                    <h4 className="font-semibold text-green-900 mb-2">Home Care Tips:</h4>
                    <ul className="list-disc list-inside space-y-1">
                      {response.homeCareTips.map((tip: string, idx: number) => (
                        <li key={idx} className="text-gray-700">{tip}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {response.preventiveAdvice && (
                  <div className="p-3 bg-green-50 rounded">
                    <p className="font-semibold text-green-900">Preventive Advice:</p>
                    <p className="text-green-800">{response.preventiveAdvice}</p>
                  </div>
                )}
              </div>
            )}

            {/* Case 2: Vet Locations */}
            {response.vets && (
              <div className="space-y-3">
                <h4 className="font-semibold text-amber-900 mb-2">Nearby Veterinary Clinics:</h4>
                {response.vets.map((vet: VetInfo, idx: number) => (
                  <div key={idx} className="p-3 border border-amber-200 rounded bg-amber-50">
                    <h5 className="font-semibold text-amber-900">{vet.name}</h5>
                    <p className="text-sm text-gray-700 flex items-center mt-1">
                      <MapPin className="w-4 h-4 mr-1" />
                      {vet.address}
                    </p>
                    <p className="text-sm text-gray-700 flex items-center mt-1">
                      <Phone className="w-4 h-4 mr-1" />
                      {vet.phone}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">Distance: {vet.distance}</p>
                    <p className="text-sm text-green-700 mt-1">{vet.availability}</p>
                  </div>
                ))}
                {response.appointmentSuggestions && (
                  <div className="p-3 bg-blue-50 rounded">
                    <p className="font-semibold text-blue-900">Suggestions:</p>
                    <p className="text-blue-800">{response.appointmentSuggestions}</p>
                  </div>
                )}
              </div>
            )}

            {/* Case 3: Emergency Dispatch */}
            {response.dispatchStatus && (
              <div className="space-y-3">
                <div className="p-4 bg-red-50 border-l-4 border-red-600 rounded">
                  <p className="font-bold text-red-900 text-lg">EMERGENCY DISPATCH: {response.dispatchStatus}</p>
                  <p className="text-red-800 mt-2">
                    <Phone className="inline w-4 h-4 mr-1" />
                    {response.rescueServiceCalled}
                  </p>
                  {response.estimatedArrival && (
                    <p className="text-red-800 mt-1">
                      <Clock className="inline w-4 h-4 mr-1" />
                      Estimated Arrival: {response.estimatedArrival}
                    </p>
                  )}
                </div>
                {response.criticalCareInstructions && (
                  <div>
                    <h4 className="font-semibold text-red-900 mb-2">Critical Care Instructions - Follow Immediately:</h4>
                    <ol className="list-decimal list-inside space-y-2">
                      {response.criticalCareInstructions.map((instruction: string, idx: number) => (
                        <li key={idx} className="text-gray-800 font-medium">{instruction}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            )}

            {response.nextSteps && (
              <div className="p-4 bg-blue-50 border-l-4 border-blue-600 rounded mt-4">
                <p className="font-semibold text-blue-900">Next Steps:</p>
                <p className="text-blue-800 whitespace-pre-line">{response.nextSteps}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  // Filter cases
  const filteredCases = cases.filter(c => {
    const severityMatch = severityFilter === 'all' || c.severity === severityFilter
    const statusMatch = statusFilter === 'all' || c.status.toLowerCase().includes(statusFilter.toLowerCase())
    return severityMatch && statusMatch
  })

  // Stats
  const todayCases = cases.filter(c => {
    const caseDate = new Date(c.timestamp).toDateString()
    const today = new Date().toDateString()
    return caseDate === today
  })
  const activeCases = cases.filter(c => c.severity === 'Case 3' || c.status.toLowerCase().includes('active'))
  const resolvedCases = cases.filter(c => c.status.toLowerCase().includes('resolved'))

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100">
      {/* Header */}
      <header className="bg-[#1E3A5F] text-white shadow-lg">
        <div className="container mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold flex items-center">
            <AlertTriangle className="w-8 h-8 mr-3" />
            24/7 Multilingual Animal Rescue Hotline
          </h1>
          <p className="text-blue-200 mt-2">Emergency assistance in 12+ languages, available anytime</p>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="container mx-auto px-4">
          <nav className="flex space-x-1">
            <button
              onClick={() => setActiveTab('emergency')}
              className={`px-6 py-4 font-semibold flex items-center transition-colors ${
                activeTab === 'emergency'
                  ? 'text-[#1E3A5F] border-b-4 border-[#1E3A5F]'
                  : 'text-gray-600 hover:text-[#1E3A5F]'
              }`}
            >
              <AlertTriangle className="w-5 h-5 mr-2" />
              Emergency Chat
            </button>
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`px-6 py-4 font-semibold flex items-center transition-colors ${
                activeTab === 'dashboard'
                  ? 'text-[#1E3A5F] border-b-4 border-[#1E3A5F]'
                  : 'text-gray-600 hover:text-[#1E3A5F]'
              }`}
            >
              <FileText className="w-5 h-5 mr-2" />
              Case Dashboard
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className={`px-6 py-4 font-semibold flex items-center transition-colors ${
                activeTab === 'settings'
                  ? 'text-[#1E3A5F] border-b-4 border-[#1E3A5F]'
                  : 'text-gray-600 hover:text-[#1E3A5F]'
              }`}
            >
              <SettingsIcon className="w-5 h-5 mr-2" />
              Settings
            </button>
          </nav>
        </div>
      </div>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {/* Emergency Chat Tab */}
        {activeTab === 'emergency' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Column - Input Form */}
            <div className="space-y-6">
              <Card>
                <CardHeader className="bg-[#1E3A5F] text-white">
                  <CardTitle>Report Emergency</CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  {/* Language Selector */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <Globe className="w-4 h-4 mr-2" />
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1E3A5F] focus:border-transparent"
                    >
                      {LANGUAGES.map(lang => (
                        <option key={lang.code} value={lang.code}>{lang.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Location Input */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center">
                      <MapPin className="w-4 h-4 mr-2" />
                      Location
                    </label>
                    <div className="flex space-x-2">
                      <Input
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Enter address or city"
                        className="flex-1"
                      />
                      <Button
                        onClick={handleAutoDetect}
                        variant="outline"
                        disabled={loading}
                      >
                        <Navigation className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Emergency Description */}
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Describe the Emergency
                    </label>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Please describe what happened to the animal, symptoms, behavior changes, etc."
                      rows={6}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1E3A5F] focus:border-transparent resize-none"
                    />
                  </div>

                  {/* Action Buttons */}
                  <div className="flex space-x-3">
                    <Button
                      onClick={handleSubmitEmergency}
                      disabled={loading || !description.trim() || !location.trim()}
                      className="flex-1 bg-[#DC2626] hover:bg-red-700 text-white"
                    >
                      {loading ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4 mr-2" />
                          Submit Emergency
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleClear}
                      variant="outline"
                      disabled={loading}
                    >
                      <Trash2 className="w-4 h-4 mr-2" />
                      Clear
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Chat History */}
              {chatHistory.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>Activity Log</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {chatHistory.map((msg, idx) => (
                        <div
                          key={idx}
                          className={`p-3 rounded-lg ${
                            msg.type === 'user'
                              ? 'bg-blue-100 border-l-4 border-blue-500'
                              : 'bg-gray-100 border-l-4 border-gray-500'
                          }`}
                        >
                          <p className="text-sm font-semibold text-gray-700">
                            {msg.type === 'user' ? 'You' : 'System'}
                          </p>
                          <p className="text-sm text-gray-800">{msg.message}</p>
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(msg.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column - Response Card */}
            <div>
              {currentCase ? (
                renderResponseCard(currentCase)
              ) : (
                <Card className="h-full flex items-center justify-center bg-gradient-to-br from-blue-50 to-white">
                  <CardContent className="text-center py-12">
                    <AlertTriangle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">
                      No Active Emergency
                    </h3>
                    <p className="text-gray-600">
                      Submit an emergency report to receive immediate assistance
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Total Cases Today</CardTitle>
                  <FileText className="w-4 h-4 text-gray-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-[#1E3A5F]">{todayCases.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Active Emergencies</CardTitle>
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-[#DC2626]">{activeCases.length}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Resolved Cases</CardTitle>
                  <CheckCircle className="w-4 h-4 text-green-500" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-[#22C55E]">{resolvedCases.length}</div>
                </CardContent>
              </Card>
            </div>

            {/* Filters */}
            <Card>
              <CardHeader>
                <CardTitle>Filter Cases</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Severity Level
                    </label>
                    <select
                      value={severityFilter}
                      onChange={(e) => setSeverityFilter(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1E3A5F] focus:border-transparent"
                    >
                      <option value="all">All Severities</option>
                      <option value="Case 1">Minor (Case 1)</option>
                      <option value="Case 2">Moderate (Case 2)</option>
                      <option value="Case 3">Critical (Case 3)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Status Filter
                    </label>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1E3A5F] focus:border-transparent"
                    >
                      <option value="all">All Statuses</option>
                      <option value="pending">Pending</option>
                      <option value="active">Active</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Cases Grid */}
            <div className="grid grid-cols-1 gap-4">
              {filteredCases.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Cases Found</h3>
                    <p className="text-gray-600">No cases match your current filters</p>
                  </CardContent>
                </Card>
              ) : (
                filteredCases.map(caseData => {
                  const badge = getSeverityBadge(caseData.severity)
                  const isExpanded = expandedCase === caseData.id

                  return (
                    <Card key={caseData.id} className="border-2">
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <span className={`px-3 py-1 rounded-full text-sm font-semibold ${badge.bg} ${badge.text}`}>
                                {badge.label}
                              </span>
                              <span className="text-sm text-gray-600">Case ID: {caseData.id}</span>
                            </div>
                            <h3 className="text-lg font-semibold text-gray-900 mb-2">
                              {caseData.animalType} Emergency
                            </h3>
                            <div className="grid grid-cols-2 gap-2 text-sm text-gray-600 mb-3">
                              <p className="flex items-center">
                                <Clock className="w-4 h-4 mr-1" />
                                {new Date(caseData.timestamp).toLocaleString()}
                              </p>
                              <p className="flex items-center">
                                <MapPin className="w-4 h-4 mr-1" />
                                {caseData.location}
                              </p>
                            </div>
                            <p className="text-gray-700 mb-3">{caseData.description}</p>
                            <p className="text-sm text-gray-600 italic">{caseData.status}</p>
                          </div>
                        </div>

                        {/* Expandable Details */}
                        {isExpanded && caseData.response && (
                          <div className="mt-4 pt-4 border-t border-gray-200">
                            {renderResponseCard(caseData)}
                          </div>
                        )}

                        <div className="mt-4 flex space-x-2">
                          <Button
                            onClick={() => setExpandedCase(isExpanded ? null : caseData.id)}
                            variant="outline"
                            size="sm"
                          >
                            {isExpanded ? 'Hide Details' : 'View Details'}
                          </Button>
                          <Button
                            onClick={() => {
                              const updatedCases = cases.map(c =>
                                c.id === caseData.id
                                  ? { ...c, status: 'Resolved - Case closed' }
                                  : c
                              )
                              setCases(updatedCases)
                            }}
                            variant="outline"
                            size="sm"
                            className="text-green-600 hover:text-green-700"
                          >
                            <CheckCircle className="w-4 h-4 mr-1" />
                            Mark Resolved
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })
              )}
            </div>
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Language Preferences</CardTitle>
              </CardHeader>
              <CardContent>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Default Language
                  </label>
                  <select
                    value={defaultLanguage}
                    onChange={(e) => {
                      setDefaultLanguage(e.target.value)
                      setLanguage(e.target.value)
                      const settings = {
                        defaultLanguage: e.target.value,
                        savedLocations,
                        autoDetectLocation,
                        smsEnabled,
                        emailEnabled
                      }
                      localStorage.setItem('animalRescueSettings', JSON.stringify(settings))
                    }}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1E3A5F] focus:border-transparent"
                  >
                    {LANGUAGES.map(lang => (
                      <option key={lang.code} value={lang.code}>{lang.name}</option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Location Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-700">Auto-Detect Location</p>
                    <p className="text-sm text-gray-600">Automatically detect your location using GPS</p>
                  </div>
                  <button
                    onClick={() => {
                      const newValue = !autoDetectLocation
                      setAutoDetectLocation(newValue)
                      const settings = {
                        defaultLanguage,
                        savedLocations,
                        autoDetectLocation: newValue,
                        smsEnabled,
                        emailEnabled
                      }
                      localStorage.setItem('animalRescueSettings', JSON.stringify(settings))
                    }}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      autoDetectLocation ? 'bg-[#22C55E]' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                        autoDetectLocation ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Saved Addresses
                  </label>
                  <div className="space-y-2">
                    {savedLocations.map((loc, idx) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                        <span className="text-sm text-gray-700">{loc}</span>
                        <button
                          onClick={() => {
                            const newLocations = savedLocations.filter((_, i) => i !== idx)
                            setSavedLocations(newLocations)
                            const settings = {
                              defaultLanguage,
                              savedLocations: newLocations,
                              autoDetectLocation,
                              smsEnabled,
                              emailEnabled
                            }
                            localStorage.setItem('animalRescueSettings', JSON.stringify(settings))
                          }}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Emergency Contacts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {emergencyContacts.map((contact, idx) => (
                    <div key={idx} className="p-3 border border-gray-200 rounded-lg">
                      <h4 className="font-semibold text-gray-900">{contact.name}</h4>
                      <p className="text-sm text-gray-600">
                        <Phone className="inline w-4 h-4 mr-1" />
                        {contact.phone}
                      </p>
                      <p className="text-sm text-gray-600">Region: {contact.region}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Notification Preferences</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-700">SMS Notifications</p>
                    <p className="text-sm text-gray-600">Receive case updates via text message</p>
                  </div>
                  <button
                    onClick={() => {
                      const newValue = !smsEnabled
                      setSmsEnabled(newValue)
                      const settings = {
                        defaultLanguage,
                        savedLocations,
                        autoDetectLocation,
                        smsEnabled: newValue,
                        emailEnabled
                      }
                      localStorage.setItem('animalRescueSettings', JSON.stringify(settings))
                    }}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      smsEnabled ? 'bg-[#22C55E]' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                        smsEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-700">Email Notifications</p>
                    <p className="text-sm text-gray-600">Receive case summaries via email</p>
                  </div>
                  <button
                    onClick={() => {
                      const newValue = !emailEnabled
                      setEmailEnabled(newValue)
                      const settings = {
                        defaultLanguage,
                        savedLocations,
                        autoDetectLocation,
                        smsEnabled,
                        emailEnabled: newValue
                      }
                      localStorage.setItem('animalRescueSettings', JSON.stringify(settings))
                    }}
                    className={`w-12 h-6 rounded-full transition-colors ${
                      emailEnabled ? 'bg-[#22C55E]' : 'bg-gray-300'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform ${
                        emailEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
