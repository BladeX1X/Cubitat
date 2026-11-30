import { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react'
import { supabase } from '../../shared/lib/supabaseClient'
import { getEditableProperty } from './editablePropertyRepository'
import { useSEO } from '../../shared/hooks/useSEO'
import { PROPERTY_IMAGE_RULES, validateImageFile } from '../../shared/lib/imageSecurity'
import { compressPublicationImage } from './compressPublicationImage'
import { usePublicationDraft } from './usePublicationDraft'
import { readCompleteDraft } from './completeDraftStorage'
import { uploadPropertyImage } from './uploadPropertyImage'
import { uploadPublicationImages } from './uploadPublicationImages'
import { editablePropertyAddress, publicPropertyLocation } from '../../shared/lib/propertyLocation'
import { logSafeEvent, sanitizeErrorReason } from '../../shared/lib/logger'
import { PHASE_TWO_ENABLED } from '../../shared/config/features'
import { createOwnedPropertyImagePreview } from '../../modules/properties/utils/privateImagePreviews'
import { normalizePropertyImageReference, PROPERTY_IMAGE_FALLBACK } from '../../modules/properties/utils/images'
import {
  OPERATION_VALUES,
  PROPERTY_TYPE_VALUES,
  operationLabels,
  propertyTypeLabels,
  type CanonicalOperation,
  type CanonicalPropertyType,
} from '../../shared/lib/propertyTaxonomy'

const AddressMap = lazy(() =>
  import('../../modules/maps/components/AddressMap').then((m) => ({ default: m.AddressMap }))
)
import {
  FileCheck,
  Upload,
  X,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Minus,
  Plus,
  Check,
  Info,
  MapPin,
} from 'lucide-react'
import { Button } from '../../shared/ui/button'
import { Input } from '../../shared/ui/input'
import { Textarea } from '../../shared/ui/textarea'
import {
  formatPhoneForDisplay,
  normalizePhoneForStorage,
  validatePhone,
} from './phone'
import { buildAmenities, getAmenitySelections } from './amenities'
import {
  buildExchangePreferences,
  emptyExchangePreferencesForm,
  exchangePreferencesToForm,
  isExchangePreferencesFormValid,
  type ExchangePreferencesForm,
} from '../../modules/properties/exchangePreferences'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../shared/ui/select'

export type PublishFormData = {
  operation: CanonicalOperation
  propertyType: CanonicalPropertyType
  description: string
  priceUsd: string
  priceCurrency: 'USD' | 'CUP' | 'MLC'
  exchangePreferences: ExchangePreferencesForm
  
  // Dirección Estructurada
  streetAddress: string
  noStreetNumber: boolean
  province: string
  municipality: string
  neighborhood: string
  location: string // Campo unificado final

  // Coordenadas geográficas (seleccionadas en el mapa)
  latitude: number | null
  longitude: number | null
  
  // Especificaciones - Características
  bedrooms: number
  bathrooms: number
  halfBathrooms: number
  parking: number
  levels: number
  floorLevel: number
  
  landSize: string
  unknownLand: boolean
  
  constructionSize: string
  unknownConstruction: boolean
  
  gardenSize: string
  noGarden: boolean
  
  ageYears: number
  isNewBuild: boolean
  unknownAge: boolean

  // Especificaciones - Amenidades (Cuba-focused)
  hasCistern: boolean
  hasStreetGas: boolean
  has220v: boolean
  hasAc: boolean
  isFurnished: boolean
  hasLandline: boolean
  hasTerrace: boolean
  hasPatio: boolean
  hasPool: boolean
  hasPortal: boolean

  // Contacto
  contactName: string
  contactPhone: string
}

const initialFormState: PublishFormData = {
  operation: 'venta',
  propertyType: 'casa',
  description: '',
  priceUsd: '',
  priceCurrency: 'USD',
  exchangePreferences: { ...emptyExchangePreferencesForm },
  
  streetAddress: '',
  noStreetNumber: false,
  province: '',
  municipality: '',
  neighborhood: '',
  location: '',

  latitude: null,
  longitude: null,
  
  bedrooms: 1,
  bathrooms: 1,
  halfBathrooms: 0,
  parking: 0,
  levels: 1,
  floorLevel: 0,
  
  landSize: '',
  unknownLand: false,
  
  constructionSize: '',
  unknownConstruction: false,
  
  gardenSize: '',
  noGarden: false,
  
  ageYears: 0,
  isNewBuild: false,
  unknownAge: false,
  
  hasCistern: false,
  hasStreetGas: false,
  has220v: false,
  hasAc: false,
  isFurnished: false,
  hasLandline: false,
  hasTerrace: false,
  hasPatio: false,
  hasPool: false,
  hasPortal: false,
  
  contactName: '',
  contactPhone: '',
}

const publishStepLabels = [
  'Dirección y ubicación',
  'Información general',
  'Características',
  'Amenidades',
  'Descripción',
  'Fotos',
  'Precio',
  'Contacto',
]

const cubanProvinces = [
  'La Habana',
  'Matanzas',
  'Santiago de Cuba',
  'Pinar del Río',
  'Artemisa',
  'Mayabeque',
  'Villa Clara',
  'Cienfuegos',
  'Sancti Spíritus',
  'Ciego de Ávila',
  'Camagüey',
  'Las Tunas',
  'Granma',
  'Holguín',
  'Guantánamo',
  'Isla de la Juventud',
]

const cubanMunicipalities: Record<string, string[]> = {
  'La Habana': [
    'Playa', 'Plaza de la Revolución', 'Centro Habana', 'La Habana Vieja',
    'Regla', 'La Habana del Este', 'Guanabacoa', 'San Miguel del Padrón',
    'Diez de Octubre', 'Cerro', 'Marianao', 'La Lisa', 'Boyeros', 'Arroyo Naranjo', 'Cotorro'
  ],
  'Matanzas': [
    'Matanzas', 'Cárdenas', 'Colón', 'Jovellanos', 'Jagüey Grande',
    'Calimete', 'Ciénaga de Zapata', 'Limonar', 'Los Arabos', 'Martí',
    'Pedro Betancourt', 'Perico', 'Unión de Reyes'
  ],
  'Santiago de Cuba': [
    'Santiago de Cuba', 'Contramaestre', 'Guamá', 'Mella', 'Palma Soriano',
    'San Luis', 'Segundo Frente', 'Songo - La Maya', 'Tercer Frente'
  ],
  'Pinar del Río': [
    'Pinar del Río', 'Consolación del Sur', 'Guane', 'La Palma', 'Los Palacios',
    'Mantua', 'Minas de Matahambre', 'San Juan y Martínez', 'San Luis', 'Sandino', 'Viñales'
  ],
  'Artemisa': [
    'Artemisa', 'Alquízar', 'Bahía Honda', 'Bauta', 'Caimito', 'Candelaria',
    'Guanajay', 'Güira de Melena', 'Mariel', 'San Antonio de los Baños', 'San Cristóbal'
  ],
  'Mayabeque': [
    'San José de las Lajas', 'Batabanó', 'Bejucal', 'Güines', 'Jaruco',
    'Madruga', 'Melena del Sur', 'Nueva Paz', 'Quivicán', 'San Nicolás', 'Santa Cruz del Norte'
  ],
  'Villa Clara': [
    'Santa Clara', 'Caibarién', 'Camajuaní', 'Cifuentes', 'Corralillo',
    'Encrucijada', 'Manicaragua', 'Placetas', 'Quemado de Güines', 'Ranchuelo',
    'Remedios', 'Sagua la Grande', 'Santo Domingo'
  ],
  'Cienfuegos': [
    'Cienfuegos', 'Abreus', 'Aguada de Pasajeros', 'Cruces', 'Cumanayagua', 'Lajas', 'Palmira', 'Rodas'
  ],
  'Sancti Spíritus': [
    'Sancti Spíritus', 'Cabaiguán', 'Fomento', 'Jatibonico', 'La Sierpe', 'Taguasco', 'Trinidad', 'Yaguajay'
  ],
  'Ciego de Ávila': [
    'Ciego de Ávila', 'Baraguá', 'Bolivia', 'Chambas', 'Ciro Redondo', 'Florencia', 'Majagua', 'Morón', 'Primero de Enero', 'Venezuela'
  ],
  'Camagüey': [
    'Camagüey', 'Carlos Manuel de Céspedes', 'Esmeralda', 'Florida', 'Guáimaro',
    'Jimaguayú', 'Minas', 'Najasa', 'Nuevitas', 'Santa Cruz del Sur', 'Sibanicú', 'Sierra de Cubitas', 'Vertientes'
  ],
  'Las Tunas': [
    'Las Tunas', 'Amancio', 'Colombia', 'Jesús Menéndez', 'Jobabo', 'Majibacoa', 'Manatí', 'Puerto Padre'
  ],
  'Granma': [
    'Bayamo', 'Bartolomé Masó', 'Buey Arriba', 'Campechuela', 'Cauto Cristo',
    'Guisa', 'Jiguaní', 'Manzanillo', 'Media Luna', 'Niquero', 'Pilón', 'Río Cauto', 'Yara'
  ],
  'Holguín': [
    'Holguín', 'Antilla', 'Báguano', 'Banes', 'Cacocum', 'Calixto García',
    'Cueto', 'Frank País', 'Gibara', 'Mayarí', 'Moa', 'Rafael Freyre', 'Sagua de Tánamo', 'Urbano Noris'
  ],
  'Guantánamo': [
    'Guantánamo', 'Baracoa', 'Caimanera', 'El Salvador', 'Imías', 'Maisí', 'Manuel Tames', 'Niceto Pérez', 'San Antonio del Sur', 'Yateras'
  ],
  'Isla de la Juventud': [
    'Isla de la Juventud'
  ]
}

type PublishPageProps = {
  userId: string
  onBack: () => void
  onSubmitSuccess: () => void
  editPropertyId?: string // When set, the form loads and updates an existing property
  resumeDraft?: boolean
  draftId?: string
}

export function PublishPage(props: PublishPageProps) {
  const restoreDraft = props.draftId !== undefined || props.editPropertyId !== undefined || props.resumeDraft !== false
  const [newDraftId] = useState(() => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`)
  const draftId = props.draftId ?? (restoreDraft || props.editPropertyId ? undefined : newDraftId)
  return <PublishForm key={JSON.stringify([props.userId, props.editPropertyId ?? null, restoreDraft, draftId ?? null])} {...props} draftId={draftId} restoreDraft={restoreDraft} />
}

function PublishForm({ userId, onBack, onSubmitSuccess, editPropertyId, draftId, restoreDraft }: PublishPageProps & { restoreDraft: boolean }) {
  const isEditMode = Boolean(editPropertyId)

  useSEO({
    title: isEditMode ? 'Editar Propiedad' : 'Publicar Propiedad',
  })

  const [step, setStep] = useState<number>(1)
  const [formData, setFormData] = useState<PublishFormData>(initialFormState)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [images, setImages] = useState<{ dataUrl: string; size: number; name: string }[]>([])
  const [hasUserChanges, setHasUserChanges] = useState(false)
  const [imagePreviewUrls, setImagePreviewUrls] = useState<Record<string, string>>({})
  const [imagePreviewErrors, setImagePreviewErrors] = useState<Record<string, boolean>>({})
  const [imagePreviewRetryKey, setImagePreviewRetryKey] = useState(0)
  const [existingAmenities, setExistingAmenities] = useState<string[]>([])
  const [submissionId, setSubmissionId] = useState<string>(() => crypto.randomUUID())
  const [isCompressing, setIsCompressing] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [submitWhenOnline, setSubmitWhenOnline] = useState(false)
  const [editLoading, setEditLoading] = useState(isEditMode)
  const [aiStatusMessage, setAiStatusMessage] = useState<string | null>(null)
  const [offlineEditNotice, setOfflineEditNotice] = useState('')
  const imageCompressionInProgress = useRef(false)
  const imagePreviewRequests = useRef(new Map<string, Promise<{ previewUrl: string; size: number } | null>>())
  const queuedSubmitRef = useRef<() => Promise<void>>(async () => {})
  const retryAttemptedRef = useRef(false)

  const [showSaveFeedback, setShowSaveFeedback] = useState<boolean>(false)
  const active = useRef(true)
  useEffect(() => {
    active.current = true
    const previewRequests = imagePreviewRequests.current
    return () => {
      active.current = false
      for (const request of previewRequests.values()) {
        void request.then(preview => {
          if (preview) URL.revokeObjectURL(preview.previewUrl)
        })
      }
      previewRequests.clear()
    }
  }, [])
  const draftValue = useMemo(() => ({ formData: { ...formData }, images, step, existingAmenities, submissionId, edited: hasUserChanges, submitWhenOnline }), [formData, images, step, existingAmenities, submissionId, hasUserChanges, submitWhenOnline])
  const draft = usePublicationDraft(userId, editPropertyId, editLoading, draftValue, saved => {
    setStep(Math.max(1, Math.min(publishStepLabels.length, saved.step)))
    if (saved.submissionId && /^[0-9a-f-]{36}$/i.test(saved.submissionId)) setSubmissionId(saved.submissionId)
    setSubmitWhenOnline(saved.submitWhenOnline === true)
    if (isEditMode && saved.edited === false) {
      // A baseline snapshot must never overwrite freshly loaded server data.
      setHasUserChanges(false)
      return
    }

    if (isEditMode && saved.edited !== true) {
      // Legacy snapshots have no dirty marker. Merge only meaningful values so
      // empty stale fields/gallery entries do not erase the server version.
      const meaningfulFormData = Object.fromEntries(
        Object.entries(saved.formData).filter(([, value]) => value !== '' && value !== null && value !== undefined),
      )
      setFormData(previous => ({ ...previous, ...meaningfulFormData }))
      if (saved.images?.length) {
        setImages(previous => {
          const existingReferences = new Set(previous.map(image => normalizePropertyImageReference(image.dataUrl)))
          return [...previous, ...saved.images.filter(image => !existingReferences.has(normalizePropertyImageReference(image.dataUrl)))]
        })
      }
      if (saved.existingAmenities?.length) setExistingAmenities(saved.existingAmenities)
      setHasUserChanges(true)
      return
    }

    setFormData(previous => ({ ...previous, ...saved.formData }))
    setImages(saved.images)
    if (saved.existingAmenities.length) setExistingAmenities(saved.existingAmenities)
    setHasUserChanges(saved.edited === true)
  }, restoreDraft, draftId)
  const progressPercent = Math.round((step / publishStepLabels.length) * 100)
  const currentStepLabel = publishStepLabels[step - 1] ?? 'Publicación'

  useEffect(() => {
    let cancelled = false
    const existingImages = images.filter(image => /\/storage\/v1\/object\/(?:public\/)?property_images\//i.test(image.dataUrl))

    void Promise.all(existingImages.map(async image => {
      let request = imagePreviewRequests.current.get(image.dataUrl)
      if (!request) {
        request = createOwnedPropertyImagePreview(image.dataUrl, userId)
        imagePreviewRequests.current.set(image.dataUrl, request)
      }
      const preview = await request
      if (cancelled) return
      if (!preview) {
        setImagePreviewErrors(previous => ({ ...previous, [image.dataUrl]: true }))
        return
      }

      setImagePreviewErrors(previous => {
        if (!previous[image.dataUrl]) return previous
        const next = { ...previous }
        delete next[image.dataUrl]
        return next
      })
      setImagePreviewUrls(previous => previous[image.dataUrl] === preview.previewUrl
        ? previous
        : { ...previous, [image.dataUrl]: preview.previewUrl })
      setImages(previous => {
        let changed = false
        const next = previous.map(item => {
          if (item.dataUrl !== image.dataUrl || item.size === preview.size) return item
          changed = true
          return { ...item, size: preview.size }
        })
        return changed ? next : previous
      })
    }))

    return () => { cancelled = true }
  }, [images, userId, imagePreviewRetryKey])

  useEffect(() => {
    if (isEditMode) return

    let cancelled = false

    async function loadSellerContact() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user || user.id !== userId) return

        const fallbackName = user.user_metadata?.full_name || user.user_metadata?.name || ''
        let profileName = ''
        let profilePhone = ''

        const { data } = await supabase
          .from('profiles')
          .select('full_name, phone')
          .eq('id', user.id)
          .maybeSingle()

        if (data) {
          profileName = typeof data.full_name === 'string' ? data.full_name : ''
          profilePhone = typeof data.phone === 'string' ? data.phone : ''
        }

        if (cancelled) return

        setFormData((prev) => ({
          ...prev,
          contactName: prev.contactName || profileName || fallbackName,
          contactPhone: prev.contactPhone || formatPhoneForDisplay(profilePhone),
        }))
      } catch (error) {
        if (cancelled) return
        logSafeEvent({
          module: 'publish',
          action: 'load_seller_contact_prefill',
          level: 'warn',
          code: sanitizeErrorReason(error),
        })
      }
    }

    loadSellerContact()

    return () => {
      cancelled = true
    }
  }, [isEditMode, userId])

  // Load existing property data when editing
  useEffect(() => {
    if (!editPropertyId) return
    const propertyId = editPropertyId
    let cancelled = false
    async function loadProperty() {
      setEditLoading(true)
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (cancelled) return
        if (!user || user.id !== userId) {
          onBack()
          return
        }

        const { data, error } = await getEditableProperty(propertyId, user.id)
        if (cancelled) return
        if (error) throw error
        if (!data) {
          onBack()
          return
        }
        if (data) {
          const features = data.features || {}
          const amenities = Array.isArray(data.amenities)
            ? data.amenities.filter((amenity: unknown): amenity is string => typeof amenity === 'string')
            : []
          const amenitySelections = getAmenitySelections(features, amenities)
          const contactInfo = data.contact_info || {}
          const coords = data.coordinates || {}
          const { streetAddress, neighborhood, municipality, province } = editablePropertyAddress(data.location || '')

          setFormData({
            operation: data.operation || 'venta',
            propertyType: data.property_type || 'casa',
            description: data.description || '',
            priceUsd: data.price_usd ? String(data.price_usd) : '',
            priceCurrency: data.price_currency === 'CUP' || data.price_currency === 'MLC' ? data.price_currency : 'USD',
            exchangePreferences: exchangePreferencesToForm(features),
            streetAddress,
            noStreetNumber: streetAddress === 'Calle s/n',
            province,
            municipality,
            neighborhood,
            location: data.location || '',
            latitude: coords.latitude || null,
            longitude: coords.longitude || null,
            bedrooms: data.bedrooms || 1,
            bathrooms: data.bathrooms || 1,
            halfBathrooms: features.halfBathrooms || 0,
            parking: data.parking || 0,
            levels: features.levels || 1,
            floorLevel: features.floorLevel || 0,
            landSize: features.landSize || '',
            unknownLand: features.unknownLand || false,
            constructionSize: features.constructionSize || String(data.area_m2 || ''),
            unknownConstruction: features.unknownConstruction || false,
            gardenSize: features.gardenSize || '',
            noGarden: features.noGarden || false,
            ageYears: data.age_years || 0,
            isNewBuild: features.isNewBuild || false,
            unknownAge: features.unknownAge || false,
            ...amenitySelections,
            contactName: contactInfo.name || '',
            contactPhone: formatPhoneForDisplay(contactInfo.phone || ''),
          })
          setExistingAmenities(amenities)
          // Load existing images as preview-only entries
          if (data.images && data.images.length > 0) {
            setImages(data.images.map((url: string, i: number) => ({
              dataUrl: normalizePropertyImageReference(url),
              size: 0,
              name: `existing-${i}.webp`,
            })))
          }
        }
      } catch (err) {
        const offlineDraft = await readCompleteDraft(userId, propertyId).catch(() => null)
        if (!cancelled && offlineDraft) {
          setFormData(previous => ({ ...previous, ...offlineDraft.formData } as PublishFormData))
          setImages(offlineDraft.images)
          setExistingAmenities(offlineDraft.existingAmenities)
          setHasUserChanges(offlineDraft.edited === true)
          setStep(Math.max(1, Math.min(publishStepLabels.length, offlineDraft.step)))
          setSubmitWhenOnline(offlineDraft.submitWhenOnline === true)
          setOfflineEditNotice('Sin conexión: se abrió la última copia guardada de esta propiedad.')
          logSafeEvent({ module: 'publish', action: 'restore_offline_property_edit', level: 'warn', code: sanitizeErrorReason(err) })
          return
        }
        if (cancelled) return
        logSafeEvent({
          module: 'publish',
          action: 'load_edit_property',
          level: 'error',
          code: sanitizeErrorReason(err),
        })
        alert('No se pudo cargar la propiedad para editar.')
        onBack()
      } finally {
        if (!cancelled) setEditLoading(false)
      }
    }
    loadProperty()

    return () => {
      cancelled = true
    }
  }, [editPropertyId, onBack, userId])

  // Guardar borrador manualmente al pulsar el botón
  async function handleSaveDraftManual() {
    try {
      await draft.save(true)
      setShowSaveFeedback(true)
      setTimeout(() => setShowSaveFeedback(false), 2500)
    } catch (err) {
      logSafeEvent({
        module: 'publish',
        action: 'save_draft_localstorage',
        level: 'warn',
        code: sanitizeErrorReason(err),
      })
      alert('Hubo un problema al guardar el borrador en tu dispositivo.')
    }
  }

  async function handleExitWithoutSaving() {
    if (isSubmitting || isCompressing || !draft.ready) return
    const shouldDiscard = window.confirm(
      'El anuncio publicado no se modificará. Se descartarán los cambios de este formulario. ¿Quieres salir sin guardar?',
    )
    if (!shouldDiscard) return

    try {
      if (isEditMode || !restoreDraft) await draft.discard()
      else await draft.restoreSavedDraft()
      onBack()
    } catch (err) {
      logSafeEvent({
        module: 'publish',
        action: 'discard_draft_before_exit',
        level: 'error',
        code: sanitizeErrorReason(err),
      })
      alert('No se pudieron cancelar los cambios. El borrador sigue disponible; inténtalo de nuevo.')
    }
  }

  // 2. Sincronizar datos de los campos de texto
  function updateFormData(updates: Partial<PublishFormData>) {
    setHasUserChanges(true)
    setFormData((prev) => {
      const next = { ...prev, ...updates }
      
      const addressParts = [
        next.streetAddress,
        next.neighborhood,
        next.municipality,
        next.province
      ].filter(Boolean)
      next.location = addressParts.join(', ')

      return next
    })
  }

  async function handleClearDraft() {
    if (window.confirm('¿Estás seguro de que quieres borrar el borrador y empezar de cero?')) {
      setFormData(initialFormState)
      setImages([])
      setStep(1)
      setHasUserChanges(false)
      try {
        await draft.discard(false)
      } catch (err) {
        logSafeEvent({
          module: 'publish',
          action: 'remove_draft_localstorage',
          level: 'warn',
          code: sanitizeErrorReason(err),
        })
      }
    }
  }

  // 3. Compresor de fotos a WebP (con canvas)
  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    if (!e.target.files) return
    if (imageCompressionInProgress.current) {
      alert('Espera a que termine el procesamiento de las fotos antes de agregar más.')
      return
    }
    const files = Array.from(e.target.files)
    
    if (images.length + files.length > 20) {
      alert('Solo puedes subir un máximo de 20 imágenes.')
      return
    }

    const validFiles: File[] = []
    let rejectedFiles = 0
    for (const file of files) {
      if (validateImageFile(file, PROPERTY_IMAGE_RULES)) {
        rejectedFiles++
      } else {
        validFiles.push(file)
      }
    }

    if (rejectedFiles > 0) {
      alert(`${rejectedFiles} imágenes fueron rechazadas. Usa JPG, PNG o WebP de hasta 10 MB.`)
    }
    if (validFiles.length === 0) return

    imageCompressionInProgress.current = true
    setIsCompressing(true)
    try {
      const newCompressed: typeof images = []

      let uploadFailures = 0
      for (const file of validFiles) {
        try {
          const result = await compressPublicationImage(file)
          newCompressed.push({
            dataUrl: result.dataUrl,
            size: result.size,
            name: file.name.replace(/\.[^/.]+$/, "") + ".webp"
          })
        } catch (err) {
          logSafeEvent({
            module: 'publish',
            action: 'compress_photo',
            level: 'error',
            code: sanitizeErrorReason(err),
          })
          uploadFailures++
        }
      }

      if (uploadFailures > 0) {
        alert(`No se pudieron procesar ${uploadFailures} imágenes debido a un formato no admitido o un archivo corrupto.`)
      }

      if (active.current && newCompressed.length > 0) {
        setHasUserChanges(true)
        setImages((prev) => [...prev, ...newCompressed])
      }
    } finally {
      imageCompressionInProgress.current = false
      if (active.current) setIsCompressing(false)
    }
  }

  function removeImage(idx: number) {
    const image = images[idx]
    const remainsInGallery = image && images.some((candidate, index) => index !== idx && candidate.dataUrl === image.dataUrl)
    if (image && !remainsInGallery) {
      const previewUrl = imagePreviewUrls[image.dataUrl]
      if (previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
        imagePreviewRequests.current.delete(image.dataUrl)
      } else if (imagePreviewErrors[image.dataUrl]) {
        imagePreviewRequests.current.delete(image.dataUrl)
      }
      setImagePreviewUrls(previous => {
        if (!previous[image.dataUrl]) return previous
        const next = { ...previous }
        delete next[image.dataUrl]
        return next
      })
      setImagePreviewErrors(previous => {
        if (!previous[image.dataUrl]) return previous
        const next = { ...previous }
        delete next[image.dataUrl]
        return next
      })
    }
    setHasUserChanges(true)
    setImages((prev) => prev.filter((_, i) => i !== idx))
  }

  function retryImagePreview(imageDataUrl: string) {
    imagePreviewRequests.current.delete(imageDataUrl)
    setImagePreviewErrors(previous => {
      if (!previous[imageDataUrl]) return previous
      const next = { ...previous }
      delete next[imageDataUrl]
      return next
    })
    setImagePreviewRetryKey(key => key + 1)
  }

  function moveImage(idx: number, direction: -1 | 1) {
    setHasUserChanges(true)
    setImages((prev) => {
      const target = idx + direction
      if (target < 0 || target >= prev.length) return prev
      const reordered = [...prev]
      const current = reordered[idx]
      reordered[idx] = reordered[target]
      reordered[target] = current
      return reordered
    })
  }

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault()

    if (!navigator.onLine) {
      setSubmitWhenOnline(true)
      setAiStatusMessage('Anuncio guardado en este dispositivo. Se enviará cuando vuelva la conexión.')
      return
    }

    let user: { id: string } | null = null
    try {
      const { data, error } = await supabase.auth.getUser()
      if (error) throw error
      user = data.user
    } catch (error) {
      logSafeEvent({
        module: 'publish',
        action: 'verify_session_before_publish',
        level: 'warn',
        code: sanitizeErrorReason(error),
      })
      alert('No se pudo confirmar tu sesión. Comprueba tu conexión e inténtalo de nuevo.')
      return
    }

    if (!user || user.id !== userId) {
      alert('Debes iniciar sesión para publicar.')
      return
    }

    if (isSubmitting || isCompressing || !draft.ready) return

    if (images.length === 0 && !isEditMode) {
      alert('Por favor, agrega al menos una foto de la propiedad.')
      return
    }

    const exchangePreferences = formData.operation === 'permuta'
      ? buildExchangePreferences(formData.exchangePreferences)
      : null
    if (formData.operation === 'permuta' && !isExchangePreferencesFormValid(formData.exchangePreferences)) {
      alert('Completa qué inmueble buscas y la diferencia de dinero antes de publicar la permuta.')
      return
    }

    let pendingImagePaths: string[] | null = null
    try {
      setIsSubmitting(true)
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error('PROPERTY_IMAGE_SESSION_REQUIRED')
      const newlyUploadedImagePaths: string[] = []
      const uploadedImages = await uploadPublicationImages(
        user.id,
        images,
        supabase.storage.from('property_images'),
        async (blob) => {
          const path = await uploadPropertyImage(blob, session.access_token)
          newlyUploadedImagePaths.push(path)
          return path
        },
      )
      pendingImagePaths = newlyUploadedImagePaths

      // 2. Preparar campos extra
      const features = {
        halfBathrooms: formData.halfBathrooms,
        levels: formData.levels,
        floorLevel: formData.floorLevel,
        landSize: formData.landSize,
        unknownLand: formData.unknownLand,
        constructionSize: formData.constructionSize,
        unknownConstruction: formData.unknownConstruction,
        gardenSize: formData.gardenSize,
        noGarden: formData.noGarden,
        isNewBuild: formData.isNewBuild,
        unknownAge: formData.unknownAge,
        hasCistern: formData.hasCistern,
        hasStreetGas: formData.hasStreetGas,
        has220v: formData.has220v,
        hasAc: formData.hasAc,
        isFurnished: formData.isFurnished,
        hasLandline: formData.hasLandline,
        hasTerrace: formData.hasTerrace,
        hasPatio: formData.hasPatio,
        hasPool: formData.hasPool,
        hasPortal: formData.hasPortal,
        ...(formData.operation === 'permuta'
          ? { exchangePreferences }
          : {}),
      }
      
      const contactInfo = {
        name: formData.contactName,
        phone: normalizePhoneForStorage(formData.contactPhone)
      }
      
      const amenities = buildAmenities(existingAmenities, {
        hasCistern: formData.hasCistern,
        hasStreetGas: formData.hasStreetGas,
        has220v: formData.has220v,
        hasAc: formData.hasAc,
        isFurnished: formData.isFurnished,
        hasLandline: formData.hasLandline,
        hasTerrace: formData.hasTerrace,
        hasPatio: formData.hasPatio,
        hasPool: formData.hasPool,
        hasPortal: formData.hasPortal,
      })

      const propertyTypeName = formData.propertyType === 'apartamento' ? 'Departamento' : formData.propertyType === 'casa' ? 'Casa' : 'Terreno'
      const operationName = formData.operation === 'alquiler' ? 'en renta' : formData.operation === 'venta' ? 'en venta' : 'en permuta'
      const generatedTitle = `${propertyTypeName} ${operationName} en ${formData.municipality || formData.neighborhood || 'Cuba'}`

      // 3. Insertar o actualizar en base de datos (con status pending_review por defecto)
      const propertyPayload = {
        title: generatedTitle,
        location: formData.location || 'Cuba',
        description: formData.description || 'Sin descripción',
        zone_id: 'all',
        operation: formData.operation,
        property_type: formData.propertyType,
        price_usd: formData.priceUsd ? Number(formData.priceUsd) : null,
        price_currency: formData.priceCurrency,
        bedrooms: formData.bedrooms,
        bathrooms: formData.bathrooms,
        parking: formData.parking,
        area_m2: Number(formData.constructionSize) || Number(formData.landSize) || 0,
        age_years: formData.ageYears,
        amenities,
        status: 'pending_review',
        moderation_message: null,
        cover_image: uploadedImages.length > 0 ? uploadedImages[0] : null,
        images: uploadedImages,
        features,
        contact_info: contactInfo,
        coordinates: (formData.latitude && formData.longitude) ? { latitude: formData.latitude, longitude: formData.longitude } : null,
      }

      let savedPropertyId = editPropertyId;
      
      setAiStatusMessage('Guardando publicación...')

      if (isEditMode && editPropertyId) {
        const { data, error } = await supabase
          .from('properties')
          .update(propertyPayload)
          .eq('id', editPropertyId)
          .eq('user_id', user.id)
          .select('id')
          .maybeSingle()
        if (error) throw error;
        if (!data?.id) throw new Error('PROPERTY_EDIT_NOT_AUTHORIZED')
      } else {
        const { data, error } = await supabase
          .from('properties')
          .insert({ ...propertyPayload, id: submissionId, user_id: user.id })
          .select('id')
          .single()
        if (error) {
          if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== '23505') throw error
          // If the server committed but the response was lost, the stable draft ID
          // lets a retry recognize its own row instead of creating a duplicate.
          const { data: existing, error: lookupError } = await supabase
            .from('properties')
            .select('id')
            .eq('id', submissionId)
            .eq('user_id', user.id)
            .maybeSingle()
          if (lookupError || !existing?.id) throw error
          if (pendingImagePaths?.length) {
            try {
              const { error: cleanupError } = await supabase.storage.from('property_images').remove(pendingImagePaths)
              if (cleanupError) throw cleanupError
            } catch (cleanupError) {
              logSafeEvent({
                module: 'publish',
                action: 'cleanup_duplicate_property_images',
                level: 'warn',
                code: sanitizeErrorReason(cleanupError),
              })
            }
          }
          savedPropertyId = existing.id
        } else if (data) savedPropertyId = data.id;
      }
      // Keep the new objects once the database row references them.
      pendingImagePaths = null

      // 4. Iniciar moderación por IA en segundo plano (Fire and forget)
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const token = session?.access_token || ''
        
        // No le hacemos await para no colgar la UI
        fetch('/api/ai-moderate', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            property_id: savedPropertyId,
            title: generatedTitle,
            location: publicPropertyLocation(formData.location),
            description: formData.description || '',
            price_usd: formData.priceUsd,
            price_currency: formData.priceCurrency,
            property_type: formData.propertyType,
            images: images.map(img => img.dataUrl)
          })
        }).catch(e => logSafeEvent({
          module: 'publish',
          action: 'async_ia_moderation',
          level: 'warn',
          code: sanitizeErrorReason(e),
        }));

        if (PHASE_TWO_ENABLED && savedPropertyId) {
          fetch('/api/phase2/property-image-duplicates', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`,
            },
            body: JSON.stringify({ property_id: savedPropertyId }),
          }).then(response => {
            if (!response.ok) {
              logSafeEvent({
                module: 'publish',
                action: 'async_image_duplicate_check',
                level: 'warn',
                code: `HTTP_${response.status}`,
              })
            }
          }).catch(e => logSafeEvent({
            module: 'publish',
            action: 'async_image_duplicate_check',
            level: 'warn',
            code: sanitizeErrorReason(e),
          }));
        }
      } catch (e) {
        logSafeEvent({
          module: 'publish',
          action: 'prepare_async_ia_moderation',
          level: 'warn',
          code: sanitizeErrorReason(e),
        });
      }
      
      setSubmitted(true)
      setSubmitWhenOnline(false)
      await draft.discard().catch(error => {
        logSafeEvent({ module: 'publish', action: 'remove_published_draft', level: 'warn', code: sanitizeErrorReason(error) })
      })
      setTimeout(() => {
        onSubmitSuccess()
      }, 3000)
    } catch (error: unknown) {
      const permissionError = error instanceof Error
        && error.message === 'PROPERTY_EDIT_NOT_AUTHORIZED'
      const databasePermissionError = typeof error === 'object' && error !== null
        && 'code' in error && error.code === '42501'
      if (pendingImagePaths?.length && (permissionError || databasePermissionError)) {
        try {
          const { error: cleanupError } = await supabase.storage.from('property_images').remove(pendingImagePaths)
          if (cleanupError) throw cleanupError
        } catch (cleanupError) {
          logSafeEvent({
            module: 'publish',
            action: 'cleanup_unreferenced_property_images',
            level: 'warn',
            code: sanitizeErrorReason(cleanupError),
          })
        }
      }
      logSafeEvent({
        module: 'publish',
        action: 'publish_property',
        level: 'error',
        code: sanitizeErrorReason(error),
      })
      const safeUploadError = error instanceof Error
        && error.message === 'No se subieron todas las fotos. Tus datos y fotos se conservan para reintentar.'
      if (retryAttemptedRef.current && submitWhenOnline) {
        setOfflineEditNotice('El envío sigue pendiente. Intentaremos de nuevo al recuperar la conexión.')
      } else {
        alert(safeUploadError
          ? error.message
          : permissionError || databasePermissionError
            ? 'No se pudo guardar porque esta cuenta no tiene permiso para editar la publicación. Confirma que estás en la cuenta que la publicó. Tus datos y fotos se conservaron para reintentar.'
            : 'No se pudo guardar la propiedad. Comprueba tu conexión e inténtalo de nuevo.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    queuedSubmitRef.current = async () => { await handleSubmit() }
  })

  useEffect(() => {
    if (!submitWhenOnline || !draft.ready) return
    const retry = () => {
      if (!navigator.onLine) return
      if (retryAttemptedRef.current) return
      retryAttemptedRef.current = true
      void queuedSubmitRef.current()
    }
    const resetAttempt = () => { retryAttemptedRef.current = false }
    window.addEventListener('online', retry)
    window.addEventListener('offline', resetAttempt)
    if (navigator.onLine) retry()
    return () => {
      window.removeEventListener('online', retry)
      window.removeEventListener('offline', resetAttempt)
    }
  }, [submitWhenOnline, draft.ready])

  function nextStep() {
    setStep((s) => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Permite saltar pasos directamente en el timeline si el paso previo es válido
  function navigateToStep(targetStep: number) {
    setStep(targetStep)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function prevStep() {
    setStep((s) => s - 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="publish-wizard-view bg-neutral-100/40 min-h-screen">
      
      {/* 1. Green Hero Header */}
      <section className="publish-hero">
        <div className="publish-hero-inner max-w-7xl mx-auto px-4 flex justify-between items-start">
          <div>
            <h1>{isEditMode ? 'Editar propiedad' : 'Publicar propiedad'}</h1>
            <p>{isEditMode ? 'Modifica los datos de tu propiedad y guarda los cambios.' : 'Asegúrate de documentar todos los datos de tu propiedad y verifica que sean correctos.'}</p>
            <div className="publish-hero-pills" aria-label="Ventajas de publicar en Cubitat">
              <span>Revisión segura</span>
              <span>Mapa automático</span>
              <span>Borrador editable</span>
            </div>
          </div>
          <div className="publish-hero-actions flex items-center gap-2">
            {showSaveFeedback && (
              <span className="text-[10px] text-emerald-100 bg-[#024a41] px-3 py-1 rounded-full font-bold animate-pulse">
                ¡Borrador guardado!
              </span>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting || isCompressing || !draft.ready}
              onClick={isEditMode ? () => handleSubmit() : handleSaveDraftManual}
              className="border-white text-white bg-transparent hover:bg-white/10 rounded-full h-9 px-4 text-xs font-bold transition-all duration-200"
            >
              {isEditMode ? (isSubmitting ? 'Guardando...' : 'Guardar Cambios') : 'Guardar Borrador'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting || isCompressing || !draft.ready}
              onClick={() => void handleExitWithoutSaving()}
              className="border-white text-white bg-transparent hover:bg-white/10 rounded-full h-9 px-4 text-xs font-bold transition-all duration-200"
            >
              Salir sin guardar
            </Button>
          </div>
        </div>
      </section>

      {/* 2. Main Overlapping Grid Wrapper */}
      <div className="publish-container max-w-7xl mx-auto px-4">
        <div className="publish-main-card">
          {draft.error && <p role="alert" className="p-4 text-sm text-red-700">{draft.error}</p>}
          {offlineEditNotice && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{offlineEditNotice}</p>}
          {editLoading || !draft.ready ? (
            <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
              {draft.error ? (
                <>
                  <p className="text-sm font-semibold text-neutral-700">No pudimos recuperar tu borrador.</p>
                  <Button type="button" variant="outline" onClick={draft.retry}>Reintentar</Button>
                </>
              ) : (
                <>
                  <span className="inline-block w-8 h-8 border-4 border-[#035f53] border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs font-bold text-neutral-500">Cargando datos de la propiedad...</p>
                </>
              )}
            </div>
          ) : submitted ? (
            <PublishSuccessCard />
          ) : (
            <>
            {submitWhenOnline && <p role="status" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Envío pendiente. Se mandará cuando vuelva la conexión.</p>}
            <div className="publish-progress-summary" aria-label="Progreso de publicación">
              <div>
                <span>Paso {step} de {publishStepLabels.length}</span>
                <strong>{currentStepLabel}</strong>
              </div>
              <div className="publish-progress-track" aria-hidden="true">
                <span style={{ width: `${progressPercent}%` }} />
              </div>
            </div>
            <div className="publish-grid-layout">
              
              {/* Left Column: Sidebar 8-Steps Timeline Navigator */}
              <PublishSidebarSteps
                currentStep={step}
                onNavigate={navigateToStep}
                formData={formData}
                images={images}
              />

              {/* Right Column: Form Container */}
              <div className="publish-form-card">
                <form onSubmit={handleSubmit} className="space-y-6">
                  
                  {step === 1 && (
                    <StepAddress
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                    />
                  )}

                  {step === 2 && (
                    <StepGeneralInfo
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 3 && (
                    <StepSpecs
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 4 && (
                    <StepAmenities
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 5 && (
                    <StepDescription
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 6 && (
                    <StepImages
                      images={images}
                      imagePreviewUrls={imagePreviewUrls}
                      imagePreviewErrors={imagePreviewErrors}
                      isCompressing={isCompressing}
                      onImageUpload={handleImageUpload}
                      onRemoveImage={removeImage}
                      onMoveImage={moveImage}
                      onRetryImagePreview={retryImagePreview}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 7 && (
                    <StepPrice
                      formData={formData}
                      onChange={updateFormData}
                      onNext={nextStep}
                      onBack={prevStep}
                    />
                  )}

                  {step === 8 && (
                    <StepContact
                      formData={formData}
                      onChange={updateFormData}
                      onBack={prevStep}
                      onClearDraft={handleClearDraft}
                      isSubmitting={isSubmitting}
                      isEditMode={isEditMode}
                      aiStatusMessage={aiStatusMessage}
                    />
                  )}

                </form>
              </div>

            </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/* ==========================================================================
   SUBCOMPONENTES: SIDEBAR DE 8 PASOS
   ========================================================================== */
function PublishSidebarSteps({
  currentStep,
  onNavigate,
  formData,
  images,
}: {
  currentStep: number
  onNavigate: (step: number) => void
  formData: PublishFormData
  images: any[]
}) {
  const stepsDef = [
    {
      num: 1,
      label: 'Propiedad',
      substeps: [
        { stepVal: 1, label: 'Dirección y Ubicación', validate: () => !!formData.streetAddress && !!formData.province && !!formData.municipality },
        { stepVal: 2, label: 'Información general', validate: () => !!formData.operation && !!formData.propertyType },
      ],
    },
    {
      num: 2,
      label: 'Especificaciones',
      substeps: [
        { stepVal: 3, label: 'Características', validate: () => (!!formData.constructionSize || formData.unknownConstruction || !!formData.landSize || formData.unknownLand) },
        { stepVal: 4, label: 'Amenidades y Servicios', validate: () => true }, // No bloqueante
        { stepVal: 5, label: 'Descripción', validate: () => formData.description.length >= 15 },
        { stepVal: 6, label: 'Imágenes', validate: () => images.length >= 1 },
      ],
    },
    {
      num: 3,
      label: 'Precio',
      substeps: [
        { stepVal: 7, label: 'Valor venta/renta', validate: () => {
          const val = parseFloat(formData.priceUsd)
          const isForeignCurrency = formData.priceCurrency !== 'USD'
          const minimum = isForeignCurrency ? 1 : formData.operation === 'alquiler' ? 100 : 1000
          if (formData.operation === 'permuta') {
            const validOptionalPrice = !formData.priceUsd || (!isNaN(val) && val >= minimum && val <= 5000000)
            return validOptionalPrice && isExchangePreferencesFormValid(formData.exchangePreferences)
          }
          if (isNaN(val)) return false
          return val >= minimum && val <= 5000000
        }},
      ],
    },
    {
      num: 4,
      label: 'Contacto',
      substeps: [
        { stepVal: 8, label: 'Contacto y Publicar', validate: () => !!formData.contactName && validatePhone(formData.contactPhone) },
      ],
    },
  ]

  // Determinar si un subpaso es accesible
  function isSubStepAccessible(targetVal: number): boolean {
    if (targetVal === 1) return true
    
    // Obtener lista plana de subpasos previos
    const flatSubsteps: { stepVal: number; validate: () => boolean }[] = []
    stepsDef.forEach(g => {
      g.substeps.forEach(s => flatSubsteps.push(s))
    })

    const currentIndex = flatSubsteps.findIndex(s => s.stepVal === targetVal)
    if (currentIndex === -1) return false

    // Verificar que todos los anteriores sean válidos
    for (let i = 0; i < currentIndex; i++) {
      if (!flatSubsteps[i].validate()) {
        return false
      }
    }
    return true
  }

  return (
    <div className="publish-sidebar-steps">
      {stepsDef.map((group) => {
        const isGroupActive = group.substeps.some((s) => s.stepVal === currentStep)
        const isGroupCompleted = group.substeps.every((s) => s.stepVal < currentStep)

        return (
          <div key={group.num} className="publish-step-group">
            <div className="publish-step-header">
              <span
                className={`publish-step-bubble ${
                  isGroupCompleted ? 'completed' : isGroupActive ? 'active' : ''
                }`}
              >
                {group.num}
              </span>
              <span>{group.label}</span>
            </div>

            <div className="publish-substeps-list">
              {group.substeps.map((sub) => {
                const isSubActive = currentStep === sub.stepVal
                const isClickable = isSubStepAccessible(sub.stepVal)

                return (
                  <button
                    key={sub.stepVal}
                    type="button"
                    disabled={!isClickable}
                    onClick={() => onNavigate(sub.stepVal)}
                    className={`publish-substep-item ${isSubActive ? 'active' : ''} disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    <span className="publish-substep-dot" />
                    <span>{sub.label}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/* ==========================================================================
   SUBCOMPONENTES: CONTADOR REUTILIZABLE
   ========================================================================== */
function FormCounter({
  label,
  value,
  min = 0,
  max = 100,
  onChange,
}: {
  label: string
  value: number
  min?: number
  max?: number
  onChange: (val: number) => void
}) {
  return (
    <div className="bg-white border border-neutral-100 rounded-xl p-4 flex flex-col items-center justify-between text-center gap-3 shadow-sm hover:border-[#035f53] transition-all duration-200">
      <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          className="w-8 h-8 rounded-full border border-neutral-200 bg-neutral-50 flex items-center justify-center text-neutral-500 hover:border-emerald-700 hover:text-emerald-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150"
        >
          <Minus size={14} strokeWidth={2.5} />
        </button>
        <span className="text-base font-extrabold text-neutral-800 w-5">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          className="w-8 h-8 rounded-full border border-neutral-200 bg-neutral-50 flex items-center justify-center text-neutral-500 hover:border-emerald-700 hover:text-emerald-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-150"
        >
          <Plus size={14} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  )
}

/* ==========================================================================
   SUBCOMPONENTES: PASOS DEL FORMULARIO
   ========================================================================== */

/* Paso 1: Dirección y Ubicación (Estructurado) */
function StepAddress({
  formData,
  onChange,
  onNext,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
}) {
  const isNextDisabled = !formData.streetAddress || !formData.province || !formData.municipality
  const shouldShowMap = Boolean(formData.province && formData.municipality)

  return (
    <div className="space-y-5">

      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">1</span>
        <span>Propiedad - Dirección y Ubicación</span>
      </div>

      {/* Two-column layout: form fields | map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Left: Address form fields */}
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Calle y Número *</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  id="chk-no-number"
                  checked={formData.noStreetNumber}
                  onChange={(e) => onChange({ noStreetNumber: e.target.checked, streetAddress: e.target.checked ? 'Calle s/n' : formData.streetAddress })}
                  className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
                />
                <label htmlFor="chk-no-number" className="text-xs text-neutral-500 font-medium cursor-pointer">Sin número (s/n)</label>
              </div>
            </div>
            <Input
              required
              disabled={formData.noStreetNumber}
              placeholder={formData.noStreetNumber ? "Sin número" : "Ej: Calle 23 #456 e/ H e I"}
              value={formData.streetAddress}
              onChange={(e) => onChange({ streetAddress: e.target.value })}
              className="h-11 border-neutral-200 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 font-semibold">Provincia *</label>
            <Select
              value={formData.province}
              onValueChange={(val) => onChange({ province: val, municipality: '', latitude: null, longitude: null })}
            >
              <SelectTrigger className="h-11 border-neutral-200 text-xs transition-colors duration-200">
                <SelectValue placeholder="Selecciona">{formData.province}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {cubanProvinces.map((prov) => (
                  <SelectItem key={prov} value={prov}>{prov}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 font-semibold">Municipio *</label>
            <Select
              value={formData.municipality}
              onValueChange={(val) => onChange({ municipality: val, latitude: null, longitude: null })}
            >
              <SelectTrigger
                disabled={!formData.province}
                className="h-11 border-neutral-200 text-xs transition-colors duration-200 disabled:opacity-50 disabled:bg-neutral-50"
              >
                <SelectValue placeholder={formData.province ? "Selecciona" : "Elige provincia primero"}>
                  {formData.municipality}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {(cubanMunicipalities[formData.province] || []).map((mun) => (
                  <SelectItem key={mun} value={mun}>{mun}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Reparto / Barrio</label>
            <Input
              placeholder="Ej: Miramar o Vedado"
              value={formData.neighborhood}
              onChange={(e) => onChange({ neighborhood: e.target.value })}
              className="h-11 border-neutral-200 text-xs"
            />
          </div>

          {/* Coordinates readout */}
          {(formData.latitude !== null && formData.longitude !== null) && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200">
              <span className="text-base">📍</span>
              <div>
                <p className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Ubicación marcada</p>
                <p className="text-[11px] text-emerald-700 font-mono">
                  {formData.latitude.toFixed(5)}, {formData.longitude.toFixed(5)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChange({ latitude: null, longitude: null })}
                className="ml-auto text-[10px] text-emerald-600 hover:text-emerald-800 font-bold underline"
              >
                Quitar
              </button>
            </div>
          )}
        </div>

        {/* Right: Interactive Map */}
        <div className="flex flex-col gap-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Ubicación en el Mapa
          </label>
          <div className="flex-1 min-h-[300px] lg:min-h-[340px]">
            {shouldShowMap ? (
              <Suspense fallback={
                <div className="w-full h-full min-h-[300px] rounded-xl bg-neutral-100 border border-neutral-200 flex items-center justify-center">
                  <div className="text-center space-y-2">
                    <div className="w-6 h-6 border-2 border-[#035f53] border-t-transparent rounded-full animate-spin mx-auto" />
                    <p className="text-[11px] text-neutral-400">Cargando mapa…</p>
                  </div>
                </div>
              }>
                <AddressMap
                  province={formData.province}
                  municipality={formData.municipality}
                  latitude={formData.latitude}
                  longitude={formData.longitude}
                  onCoordinatesChange={(lat, lng) => onChange({ latitude: lat, longitude: lng })}
                />
              </Suspense>
            ) : (
              <div className="w-full h-full min-h-[300px] rounded-xl bg-neutral-50 border border-dashed border-neutral-200 flex items-center justify-center p-6">
                <div className="max-w-xs text-center space-y-3">
                  <MapPin className="w-8 h-8 text-[#035f53] mx-auto" />
                  <p className="text-sm font-bold text-neutral-800">Selecciona provincia y municipio</p>
                  <p className="text-xs text-neutral-500 leading-relaxed">
                    El mapa se abrirá automáticamente con la vista del municipio para que puedas marcar la ubicación exacta.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      <div className="flex justify-end pt-2">
        <Button
          type="button"
          disabled={isNextDisabled}
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 2: Información General (Tipo de operación y Tipo de propiedad en botones premium) */
function StepGeneralInfo({
  formData,
  onChange,
  onNext,
  onBack,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
  onBack: () => void
}) {
  return (
    <div className="space-y-6">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">1</span>
        <span>Propiedad - Información General</span>
      </div>

      {/* Operación */}
      <div className="space-y-3">
        <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 font-semibold block">¿Qué tipo de anuncio deseas publicar?</label>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {OPERATION_VALUES.map((op) => {
            const isActive = formData.operation === op
            return (
              <button
                key={op}
                type="button"
                onClick={() => onChange({ operation: op })}
                className={`py-3 px-2 rounded-xl border text-xs font-bold text-center transition-all duration-200 capitalize ${
                  isActive
                    ? 'border-[#035f53] bg-emerald-50/40 text-[#035f53] shadow-sm'
                    : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                }`}
              >
                {operationLabels[op].publish}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tipo de Inmueble */}
      <div className="space-y-3">
        <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 font-semibold block">¿Qué tipo de inmueble es?</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PROPERTY_TYPE_VALUES.map((type) => {
            const isActive = formData.propertyType === type
            return (
              <button
                key={type}
                type="button"
                onClick={() => onChange({ propertyType: type })}
                className={`py-3 px-3 rounded-xl border text-sm font-bold text-center transition-all duration-200 capitalize ${
                  isActive
                    ? 'border-[#035f53] bg-emerald-50/40 text-[#035f53] shadow-sm'
                    : 'border-neutral-200 text-neutral-500 hover:border-neutral-300'
                }`}
              >
                {propertyTypeLabels[type].publish}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 3: Características */
function StepSpecs({
  formData,
  onChange,
  onNext,
  onBack,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
  onBack: () => void
}) {
  const isNextDisabled =
    (!formData.constructionSize && !formData.unknownConstruction) &&
    (!formData.landSize && !formData.unknownLand)

  return (
    <div className="space-y-6">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">2</span>
        <span>Especificaciones - Características</span>
      </div>

      {formData.propertyType !== 'terreno' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-1 animate-scaleUp">
          <FormCounter label="Recámaras" value={formData.bedrooms} min={1} onChange={(val) => onChange({ bedrooms: val })} />
          <FormCounter label="Baños" value={formData.bathrooms} min={1} onChange={(val) => onChange({ bathrooms: val })} />
          <FormCounter label="Medios Baños" value={formData.halfBathrooms} min={0} onChange={(val) => onChange({ halfBathrooms: val })} />
          <FormCounter label="Número de Niveles" value={formData.levels} min={1} onChange={(val) => onChange({ levels: val })} />
          {formData.propertyType === 'apartamento' && (
            <FormCounter label="Piso / Nivel" value={formData.floorLevel} min={0} onChange={(val) => onChange({ floorLevel: val })} />
          )}
          <FormCounter label="Estacionamiento" value={formData.parking} min={0} onChange={(val) => onChange({ parking: val })} />
        </div>
      )}

      {/* Tamaños */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        {/* Construcción */}
        {formData.propertyType !== 'terreno' && (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Construcción *</label>
              <div className="flex items-center gap-1">
                <input
                  type="checkbox"
                  id="chk-unk-const"
                  checked={formData.unknownConstruction}
                  onChange={(e) => onChange({ unknownConstruction: e.target.checked, constructionSize: e.target.checked ? '' : formData.constructionSize })}
                  className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
                />
                <label htmlFor="chk-unk-const" className="text-[10px] text-neutral-500 font-bold cursor-pointer">No sé</label>
              </div>
            </div>
            <div className="relative">
              <Input
                type="number"
                disabled={formData.unknownConstruction}
                placeholder={formData.unknownConstruction ? "No sé" : "Ej: 90"}
                value={formData.constructionSize}
                onChange={(e) => onChange({ constructionSize: e.target.value })}
                className="h-11 border-neutral-200 text-xs pr-10"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">m²</span>
            </div>
          </div>
        )}

        {/* Terreno */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Terreno *</label>
            <div className="flex items-center gap-1">
              <input
                type="checkbox"
                id="chk-unk-land"
                checked={formData.unknownLand}
                onChange={(e) => onChange({ unknownLand: e.target.checked, landSize: e.target.checked ? '' : formData.landSize })}
                className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
              />
              <label htmlFor="chk-unk-land" className="text-[10px] text-neutral-500 font-bold cursor-pointer">No sé</label>
            </div>
          </div>
          <div className="relative">
            <Input
              type="number"
              disabled={formData.unknownLand}
              placeholder={formData.unknownLand ? "No sé" : "Ej: 150"}
              value={formData.landSize}
              onChange={(e) => onChange({ landSize: e.target.value })}
              className="h-11 border-neutral-200 text-xs pr-10"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">m²</span>
          </div>
        </div>

      </div>

      {/* Jardín y Antigüedad */}
      {formData.propertyType !== 'terreno' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Jardín</label>
              <div className="flex items-center gap-1">
                <input
                  type="checkbox"
                  id="chk-no-garden"
                  checked={formData.noGarden}
                  onChange={(e) => onChange({ noGarden: e.target.checked, gardenSize: e.target.checked ? '' : formData.gardenSize })}
                  className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
                />
                <label htmlFor="chk-no-garden" className="text-[10px] text-neutral-500 font-bold cursor-pointer">Sin jardín</label>
              </div>
            </div>
            <div className="relative">
              <Input
                type="number"
                disabled={formData.noGarden}
                placeholder={formData.noGarden ? "Sin jardín" : "Ej: 20"}
                value={formData.gardenSize}
                onChange={(e) => onChange({ gardenSize: e.target.value })}
                className="h-11 border-neutral-200 text-xs pr-10"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">m²</span>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Antigüedad (Años)</label>
            <div className="flex gap-4 items-center h-11 border border-neutral-200 rounded-md px-3 bg-white">
              <div className="flex items-center gap-1">
                <input
                  type="checkbox"
                  id="chk-new"
                  checked={formData.isNewBuild}
                  onChange={(e) => onChange({ isNewBuild: e.target.checked, ageYears: e.target.checked ? 0 : formData.ageYears, unknownAge: e.target.checked ? false : formData.unknownAge })}
                  className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
                />
                <label htmlFor="chk-new" className="text-xs text-neutral-500 font-medium cursor-pointer">Nuevo</label>
              </div>
              <div className="flex items-center gap-1">
                <input
                  type="checkbox"
                  id="chk-unk-age"
                  checked={formData.unknownAge}
                  onChange={(e) => onChange({ unknownAge: e.target.checked, ageYears: e.target.checked ? 0 : formData.ageYears, isNewBuild: e.target.checked ? false : formData.isNewBuild })}
                  className="rounded border-neutral-300 text-emerald-700 focus:ring-emerald-700"
                />
                <label htmlFor="chk-unk-age" className="text-xs text-neutral-500 font-medium cursor-pointer">No sé</label>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* Mostrar contador de años si no es nuevo ni desconocido */}
      {formData.propertyType !== 'terreno' && !formData.isNewBuild && !formData.unknownAge && (
        <FormCounter
          label="Años desde la construcción"
          value={formData.ageYears}
          min={0}
          onChange={(val) => onChange({ ageYears: val })}
        />
      )}

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          disabled={isNextDisabled}
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 4: Amenidades y Servicios (Cuba-Focused Checkboxes) */
function StepAmenities({
  formData,
  onChange,
  onNext,
  onBack,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
  onBack: () => void
}) {
  const amenitiesDef: Array<{
    key: keyof Pick<
      PublishFormData,
      'hasCistern' | 'hasStreetGas' | 'has220v' | 'hasAc' | 'isFurnished'
        | 'hasLandline' | 'hasTerrace' | 'hasPatio' | 'hasPool' | 'hasPortal'
    >
    label: string
    desc: string
  }> = [
    { key: 'hasCistern', label: 'Cisterna / Tanque elevado', desc: 'Suministro de agua propio' },
    { key: 'hasStreetGas', label: 'Gas de la calle', desc: 'Gas licuado directo por tubería' },
    { key: 'has220v', label: 'Corriente 220v', desc: 'Ideal para aires acondicionados' },
    { key: 'hasAc', label: 'Aire acondicionado', desc: 'Split o consolas instaladas' },
    { key: 'isFurnished', label: 'Totalmente amueblado', desc: 'Mobiliario y electrodomésticos incluidos' },
    { key: 'hasLandline', label: 'Teléfono fijo', desc: 'Línea de telefonía fija de Etecsa' },
    { key: 'hasTerrace', label: 'Terraza / Azotea libre', desc: 'Espacio al aire libre propio o libre' },
    { key: 'hasPatio', label: 'Patio', desc: 'Área exterior privada o de uso propio' },
    { key: 'hasPool', label: 'Piscina', desc: 'Piscina propia o del inmueble' },
    { key: 'hasPortal', label: 'Portal', desc: 'Entrada techada exterior' },
  ]

  return (
    <div className="space-y-5">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">2</span>
        <span>Especificaciones - Amenidades y Servicios</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {amenitiesDef.map((am) => {
          const isChecked = formData[am.key]
          return (
            <div
              key={am.key}
              onClick={() => onChange({ [am.key]: !isChecked })}
              className={`p-4 rounded-xl border flex items-start gap-3 cursor-pointer select-none transition-all duration-200 ${
                isChecked
                  ? 'border-[#035f53] bg-emerald-50/20'
                  : 'border-neutral-200 bg-white hover:border-neutral-300'
              }`}
            >
              <div className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                isChecked ? 'bg-[#035f53] border-[#035f53] text-white' : 'border-neutral-300 bg-white'
              }`}>
                {isChecked && <Check size={10} strokeWidth={4} />}
              </div>
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-neutral-800 block">{am.label}</span>
                <span className="text-[10px] text-neutral-400 block">{am.desc}</span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 5: Descripción (Con AI Generator local) */
function StepDescription({
  formData,
  onChange,
  onNext,
  onBack,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
  onBack: () => void
}) {
  const isNextDisabled = formData.description.length < 15

  return (
    <div className="space-y-5">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">2</span>
        <span>Especificaciones - Descripción</span>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between items-center">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Escribe una descripción *</label>
        </div>
        <Textarea
          required
          rows={7}
          placeholder="Describe la construcción, facilidades de pago, accesibilidad, etc. (Mínimo 15 caracteres)"
          value={formData.description}
          onChange={(e) => onChange({ description: e.target.value })}
          className="border-neutral-200 text-xs"
        />
        {formData.description.length < 15 && formData.description.length > 0 && (
          <span className="text-[10px] text-red-500 font-bold block animate-pulse">La descripción debe tener al menos 15 caracteres. Falta {15 - formData.description.length}.</span>
        )}
      </div>

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          disabled={isNextDisabled}
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 6: Imágenes (Uploader WebP obligatorio) */
function StepImages({
  images,
  imagePreviewUrls,
  imagePreviewErrors,
  isCompressing,
  onImageUpload,
  onRemoveImage,
  onMoveImage,
  onRetryImagePreview,
  onNext,
  onBack,
}: {
  images: { dataUrl: string; size: number; name: string }[]
  imagePreviewUrls: Readonly<Record<string, string>>
  imagePreviewErrors: Readonly<Record<string, boolean>>
  isCompressing: boolean
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveImage: (idx: number) => void
  onMoveImage: (idx: number, direction: -1 | 1) => void
  onRetryImagePreview: (imageDataUrl: string) => void
  onNext: () => void
  onBack: () => void
}) {
  const isNextDisabled = images.length === 0

  return (
    <div className="space-y-5">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">2</span>
        <span>Especificaciones - Imágenes</span>
      </div>

      <div className="space-y-3">
        <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Sube fotos del inmueble (Mínimo 1, Máximo 20)</label>
        
        <div
          role="group"
          aria-label="Cargar fotos"
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = 'copy'
          }}
          onDrop={(event) => {
            event.preventDefault()
            onImageUpload({ target: { files: event.dataTransfer.files } } as React.ChangeEvent<HTMLInputElement>)
          }}
          className="relative flex flex-col items-center justify-center border-2 border-dashed border-neutral-200 hover:border-[#035f53] rounded-xl p-8 bg-neutral-50/50 cursor-pointer transition-colors duration-200 group"
        >
          <input
            type="file"
            multiple
            accept="image/*"
            disabled={isCompressing}
            onChange={onImageUpload}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <Upload size={28} className="text-neutral-400 group-hover:text-[#035f53] transition-colors duration-200 mb-2" />
          <span className="text-xs font-bold text-neutral-700">Arrastra imágenes o búscalas</span>
        </div>

        {isCompressing && (
          <div role="status" className="text-xs font-semibold text-emerald-800 flex items-center gap-2 py-1 animate-pulse">
            <span className="inline-block w-4 h-4 border-2 border-emerald-800 border-t-transparent rounded-full animate-spin" />
            Preparando las fotos…
          </div>
        )}

        {images.length > 0 && (
          <div className="grid grid-cols-4 gap-2 pt-2 animate-scaleUp">
            {images.map((img, idx) => (
              <div key={`${img.name}-${idx}`} role="group" aria-label={`Foto ${idx + 1}: ${img.name}`} className="relative aspect-square bg-neutral-100 border border-neutral-200 rounded-lg overflow-hidden group">
                {(/\/storage\/v1\/object\/(?:public\/)?property_images\//i.test(img.dataUrl)) && !imagePreviewUrls[img.dataUrl] && (
                  <div className="absolute inset-x-2 bottom-8 z-10 rounded bg-white/95 px-2 py-1 text-center text-[10px] text-neutral-700 shadow">
                    {imagePreviewErrors[img.dataUrl] ? (
                      <>
                        <p role="status">No se pudo cargar esta foto.</p>
                        <button type="button" className="mt-1 min-h-7 font-semibold text-emerald-800 underline" onClick={() => onRetryImagePreview(img.dataUrl)} aria-label={`Reintentar carga de Foto ${idx + 1}`}>Reintentar</button>
                      </>
                    ) : <p role="status">Cargando foto…</p>}
                  </div>
                )}
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url(${imagePreviewUrls[img.dataUrl] || (/\/storage\/v1\/object\/(?:public\/)?property_images\//i.test(img.dataUrl) ? PROPERTY_IMAGE_FALLBACK : img.dataUrl)})` }}
                />
                <button
                  type="button"
                  onClick={() => onRemoveImage(idx)}
                  className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded-full p-1 shadow transition-colors duration-200"
                  aria-label={`Eliminar ${img.name}`}
                >
                  <X size={10} />
                </button>
                <div className="absolute bottom-0 left-0 right-0 bg-black/50 text-[8px] text-white flex items-center justify-between gap-1 px-1 py-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveImage(idx, -1)}
                    className="min-h-6 min-w-6 flex items-center justify-center rounded disabled:opacity-30"
                    aria-label={`Mover ${img.name} antes`}
                  >
                    <ChevronLeft size={12} />
                  </button>
                  <span className="min-w-0 flex-1 truncate text-center">{(img.size / 1024).toFixed(1)} KB</span>
                  <button
                    type="button"
                    disabled={idx === images.length - 1}
                    onClick={() => onMoveImage(idx, 1)}
                    className="min-h-6 min-w-6 flex items-center justify-center rounded disabled:opacity-30"
                    aria-label={`Mover ${img.name} después`}
                  >
                    <ChevronRight size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {images.length === 0 && (
          <div className="p-3 bg-red-50 border border-red-100 rounded-lg text-[11px] text-red-700 flex items-center gap-2 font-semibold">
            <Info size={14} className="shrink-0" />
            <span>Debes subir al menos 1 fotografía de tu propiedad para continuar.</span>
          </div>
        )}
      </div>

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          disabled={isNextDisabled}
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 7: Precio y moneda declarados por el anunciante. */
function StepPrice({
  formData,
  onChange,
  onNext,
  onBack,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onNext: () => void
  onBack: () => void
}) {
  const priceVal = parseFloat(formData.priceUsd)
  const isRental = formData.operation === 'alquiler'
  const isExchange = formData.operation === 'permuta'
  const minPrice = formData.priceCurrency === 'USD' ? (isRental ? 100 : 1000) : 1
  const maxPrice = 5000000

  // Validaciones
  const hasError = Boolean(formData.priceUsd) && (isNaN(priceVal) || priceVal < minPrice || priceVal > maxPrice)
  const exchangeError = isExchange && !isExchangePreferencesFormValid(formData.exchangePreferences)
  const isNextDisabled = isExchange ? hasError || exchangeError : !formData.priceUsd || hasError
  const selectedExchangeTypeLabel = formData.exchangePreferences.propertyType === 'indiferente'
    ? 'Cualquier tipo'
    : formData.exchangePreferences.propertyType
      ? propertyTypeLabels[formData.exchangePreferences.propertyType].publish
      : ''
  const cashAdjustmentLabel = {
    none: 'Sin diferencia',
    pay: 'Puedo pagar hasta',
    receive: 'Espero recibir hasta',
    negotiable: 'Negociable',
  }[formData.exchangePreferences.cashAdjustment]
  const updateExchange = (updates: Partial<ExchangePreferencesForm>) => onChange({
    exchangePreferences: { ...formData.exchangePreferences, ...updates },
  })

  return (
    <div className="space-y-5">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">3</span>
        <span>{isExchange ? 'Valor y preferencias de permuta' : 'Precio - Valor venta/renta'}</span>
      </div>

      <div className="space-y-2">
        <label htmlFor="price-usd" className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
          {isExchange ? `Valor estimado (${formData.priceCurrency}, opcional)` : `Precio en ${formData.priceCurrency} *`}
        </label>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px]">
          <div className="relative">
            <Input
              id="price-usd"
              required={!isExchange}
              type="number"
              min={minPrice}
              max={maxPrice}
              step="any"
              placeholder={isRental ? 'Ej: 250' : 'Ej: 45000'}
              value={formData.priceUsd}
              onChange={(e) => onChange({ priceUsd: e.target.value })}
              className={`h-11 text-xs pr-12 ${hasError && formData.priceUsd ? 'border-red-500 focus-visible:ring-red-500/20' : 'border-neutral-200'}`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-neutral-400">{formData.priceCurrency}</span>
          </div>
          <Select value={formData.priceCurrency} onValueChange={(value) => onChange({ priceCurrency: value as PublishFormData['priceCurrency'] })}>
            <SelectTrigger className="h-11 border-neutral-200 text-xs" aria-label="Moneda del precio">
              <SelectValue placeholder="Moneda" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="USD">USD · Dólares</SelectItem>
              <SelectItem value="CUP">CUP · Pesos cubanos</SelectItem>
              <SelectItem value="MLC">MLC</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Mensaje de error personalizado en base a la operación */}
        {hasError && formData.priceUsd && (
          <div className="text-[10px] text-red-500 font-bold space-y-0.5">
            {priceVal < minPrice && (
              <span>El valor mínimo permitido es {minPrice} {formData.priceCurrency}.</span>
            )}
            {priceVal > maxPrice && (
              <span>El precio máximo permitido es 5,000,000 {formData.priceCurrency} (verifica que no haya ceros adicionales).</span>
            )}
          </div>
        )}

        <div className="p-3 bg-neutral-50 border border-neutral-100 rounded-lg text-[10px] text-neutral-500 leading-relaxed">
          <strong>{isExchange ? 'Valor de referencia:' : 'Regla de mercado:'}</strong>{' '}
          {isExchange
            ? 'Puedes indicar cuánto estimas que vale la propiedad que ofreces. El dinero adicional de la permuta se especifica por separado.'
            : 'Selecciona la moneda declarada por el anunciante. El importe se mostrará en esa moneda y no se convierte automáticamente.'}
        </div>
      </div>

      {isExchange && (
        <div className="border-t border-neutral-200 pt-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-800">Qué buscas a cambio</h3>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
              Describe el inmueble deseado y si habría una diferencia de dinero.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Tipo de inmueble *</label>
              <Select value={formData.exchangePreferences.propertyType} onValueChange={(value) => updateExchange({ propertyType: value as ExchangePreferencesForm['propertyType'] })}>
                <SelectTrigger className="h-11 border-neutral-200 text-xs" aria-label="Tipo de inmueble que busca">
                  <SelectValue placeholder="Selecciona un tipo">{selectedExchangeTypeLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="indiferente">Cualquier tipo</SelectItem>
                  {PROPERTY_TYPE_VALUES.map((type) => <SelectItem key={type} value={type}>{propertyTypeLabels[type].publish}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Provincia deseada</label>
              <Select value={formData.exchangePreferences.province} onValueChange={(province) => updateExchange({ province, municipality: '' })}>
                <SelectTrigger className="h-11 border-neutral-200 text-xs" aria-label="Provincia que busca">
                  <SelectValue placeholder="Cualquier provincia">{formData.exchangePreferences.province}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {cubanProvinces.map((province) => <SelectItem key={province} value={province}>{province}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Municipio deseado</label>
              <Select
                value={formData.exchangePreferences.municipality}
                onValueChange={(municipality) => updateExchange({ municipality })}
              >
                <SelectTrigger disabled={!formData.exchangePreferences.province} className="h-11 border-neutral-200 text-xs" aria-label="Municipio que busca">
                  <SelectValue placeholder="Cualquier municipio">{formData.exchangePreferences.municipality}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {(cubanMunicipalities[formData.exchangePreferences.province] || []).map((municipality) => (
                    <SelectItem key={municipality} value={municipality}>{municipality}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="exchange-bedrooms" className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Dormitorios mín.</label>
                <Input id="exchange-bedrooms" type="number" min="0" max="20" value={formData.exchangePreferences.minBedrooms} onChange={(event) => updateExchange({ minBedrooms: Math.max(0, Number(event.target.value)) })} className="h-11 border-neutral-200 text-xs" />
              </div>
              <div className="space-y-1">
                <label htmlFor="exchange-area" className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Área mín. m²</label>
                <Input id="exchange-area" type="number" min="1" value={formData.exchangePreferences.minAreaM2} onChange={(event) => updateExchange({ minAreaM2: event.target.value })} className="h-11 border-neutral-200 text-xs" />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Diferencia de dinero</label>
              <Select value={formData.exchangePreferences.cashAdjustment} onValueChange={(value) => updateExchange({ cashAdjustment: value as ExchangePreferencesForm['cashAdjustment'], cashAmountUsd: '' })}>
                <SelectTrigger className="h-11 border-neutral-200 text-xs" aria-label="Diferencia de dinero">
                  <SelectValue>{cashAdjustmentLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Sin diferencia</SelectItem>
                  <SelectItem value="pay">Puedo pagar hasta</SelectItem>
                  <SelectItem value="receive">Espero recibir hasta</SelectItem>
                  <SelectItem value="negotiable">Negociable</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {(formData.exchangePreferences.cashAdjustment === 'pay' || formData.exchangePreferences.cashAdjustment === 'receive') && (
              <div className="space-y-1">
                <label htmlFor="exchange-cash" className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Monto máximo en USD *</label>
                <Input id="exchange-cash" type="number" min="1" max="5000000" value={formData.exchangePreferences.cashAmountUsd} onChange={(event) => updateExchange({ cashAmountUsd: event.target.value })} className="h-11 border-neutral-200 text-xs" />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <label htmlFor="exchange-notes" className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Otros detalles</label>
            <Textarea id="exchange-notes" maxLength={500} placeholder="Ej: cerca del mar, planta baja o con posibilidad de ampliar" value={formData.exchangePreferences.notes} onChange={(event) => updateExchange({ notes: event.target.value })} className="min-h-24 border-neutral-200 text-xs" />
            <span className="block text-right text-[9px] text-neutral-400">{formData.exchangePreferences.notes.length}/500</span>
          </div>

          {exchangeError && (
            <p className="text-[10px] font-bold text-red-500">
              Selecciona qué tipo de inmueble buscas y completa el monto cuando corresponda.
            </p>
          )}
        </div>
      )}

      <div className="flex justify-between pt-4 border-t border-neutral-100">
        <Button
          type="button"
          variant="outline"
          onClick={onBack}
          className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
        >
          Atrás
        </Button>
        <Button
          type="button"
          disabled={isNextDisabled}
          onClick={onNext}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200"
        >
          Continuar
        </Button>
      </div>
    </div>
  )
}

/* Paso 8: Contacto */
function StepContact({
  formData,
  onChange,
  onBack,
  onClearDraft,
  isSubmitting,
  isEditMode,
  aiStatusMessage,
}: {
  formData: PublishFormData
  onChange: (updates: Partial<PublishFormData>) => void
  onBack: () => void
  onClearDraft: () => void
  isSubmitting: boolean
  isEditMode: boolean
  aiStatusMessage: string | null
}) {
  const isPhoneValid = validatePhone(formData.contactPhone)
  const isSubmitDisabled = !formData.contactName || !isPhoneValid

  return (
    <div className="space-y-5">
      <div className="publish-form-card-header">
        <span className="publish-step-bubble active text-[10px]">4</span>
        <span>Contacto - Contacto y Publicar</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        
        <div className="space-y-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Nombre de contacto *</label>
          <Input
            required
            placeholder="Ej: Alejandro Gómez"
            value={formData.contactName}
            onChange={(e) => onChange({ contactName: e.target.value })}
            className="h-11 border-neutral-200 text-xs"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">Teléfono / WhatsApp *</label>
          <Input
            required
            type="tel"
            placeholder="Ej: +52 55 1234 5678"
            value={formData.contactPhone}
            onChange={(e) => onChange({ contactPhone: e.target.value })}
            onBlur={(e) => onChange({ contactPhone: formatPhoneForDisplay(e.target.value) })}
            className={`h-11 text-xs ${!isPhoneValid && formData.contactPhone ? 'border-red-500 focus-visible:ring-red-500/20' : 'border-neutral-200'}`}
          />
          <span className="text-[9px] text-neutral-500 font-semibold block mt-1">
            Puede ser de cualquier país. Recomendamos incluir el código internacional.
          </span>
          {!isPhoneValid && formData.contactPhone && (
            <span className="text-[9px] text-red-500 font-bold block mt-1">
              Ingresa un teléfono válido de 7 a 15 dígitos.
            </span>
          )}
        </div>

      </div>

      <div className="flex justify-between pt-6 border-t border-neutral-100">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={onBack}
            className="rounded-full h-11 px-6 text-xs font-bold border-neutral-200 hover:bg-neutral-50 transition-colors duration-200"
          >
            Atrás
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={onClearDraft}
            className="rounded-full h-11 px-4 text-xs font-bold text-red-500 hover:bg-red-50 transition-colors duration-200"
          >
            Borrar Borrador
          </Button>
        </div>
        
        <Button
          type="submit"
          disabled={isSubmitDisabled || isSubmitting}
          className="bg-[#035f53] hover:bg-[#024a41] text-white rounded-full h-11 px-8 text-xs font-bold transition-colors duration-200 shadow-md"
        >
          {isSubmitting ? (aiStatusMessage || (isEditMode ? 'Guardando...' : 'Publicando...')) : (isEditMode ? 'Guardar Cambios' : 'Publicar Propiedad')}
        </Button>
      </div>
    </div>
  )
}

/* Success Card */
function PublishSuccessCard() {
  return (
    <div className="text-center space-y-4 max-w-md mx-auto py-12 animate-scaleUp">
      <div className="flex items-center justify-center w-16 h-16 rounded-full bg-emerald-100 text-emerald-800 mx-auto">
        <FileCheck size={32} />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-neutral-900">¡Publicación recibida!</h2>
        <p className="text-xs text-neutral-500 leading-relaxed">
          Tu propiedad ha sido registrada con éxito. De acuerdo a nuestras políticas de seguridad para Cuba, un revisor verificará los datos antes de que aparezca pública en el catálogo.
        </p>
      </div>
      <div className="flex items-center justify-center gap-2 py-2 px-4 bg-emerald-50 rounded-full text-[10px] font-bold text-emerald-800 w-fit mx-auto">
        <Sparkles size={12} />
        <span>Borrador limpiado automáticamente</span>
      </div>
    </div>
  )
}
