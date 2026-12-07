export const DEMO = import.meta.env.VITE_DEMO === '1'

const BASE = import.meta.env.VITE_API || '/api'
let token = localStorage.getItem('token') || ''

export function setToken(value) {
  token = value || ''
  if (value) localStorage.setItem('token', value)
  else localStorage.removeItem('token')
}

export function getToken() {
  return token
}

export class ApiError extends Error {
  constructor(message, errors, status) {
    super(message)
    this.errors = errors || {}
    this.status = status
  }
}

function buildQuery(params) {
  if (!params) return ''
  const search = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    search.append(key, value)
  })
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export async function api(path, options = {}) {
  const { method = 'GET', body, params, form } = options
  if (DEMO) {
    const { demoRequest } = await import('./demo/mockApi.js')
    return demoRequest(path, { method, body, params })
  }
  const url = `${BASE}${path}${buildQuery(params)}`
  const headers = {}
  if (token) headers.Authorization = `Token ${token}`
  let payload
  if (form) payload = form
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  const response = await fetch(url, { method, headers, body: payload })
  if (response.status === 401) {
    setToken('')
    if (!path.startsWith('/auth/login')) window.dispatchEvent(new Event('pharmacy:logout'))
  }
  const contentType = response.headers.get('content-type') || ''
  let data = null
  if (contentType.includes('application/json')) data = await response.json()
  else if (contentType.includes('text/csv')) data = await response.blob()
  if (!response.ok) {
    const detail = (data && data.detail) || `تعذّر إتمام الطلب (${response.status})`
    throw new ApiError(detail, data && data.errors, response.status)
  }
  return data
}

export function downloadFile(path, params) {
  if (DEMO) return
  const url = `${BASE}${path}${buildQuery(params)}`
  fetch(url, { headers: token ? { Authorization: `Token ${token}` } : {} })
    .then(async (response) => {
      if (!response.ok) throw new Error('download failed')
      const blob = await response.blob()
      const name = (response.headers.get('content-disposition') || '').match(/filename="?([^"]+)"?/)?.[1]
        || 'export.csv'
      const link = document.createElement('a')
      link.href = URL.createObjectURL(blob)
      link.download = name
      link.click()
      URL.revokeObjectURL(link.href)
    })
}
