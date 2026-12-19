import { z } from 'zod'

export const requestFormSchema = z.object({
  description: z
    .string()
    .trim()
    .min(20, 'Describe the part and the stopped line in at least 20 characters.'),
  factoryId: z.string().min(1, 'Select the affected factory.'),
  quantity: z
    .string()
    .trim()
    .min(1, 'Enter the required quantity.')
    .refine((value) => /^\d+$/.test(value) && Number(value) > 0, 'Enter a whole number above zero'),
  urgency: z.enum(['critical', 'high', 'standard']),
  lossPerHour: z
    .string()
    .trim()
    .min(1, 'Enter the production loss per hour.')
    .refine((value) => /^\d+$/.test(value) && Number(value) > 0, 'Enter an amount above zero'),
  line: z.string().trim().max(60, 'Keep the line reference under 60 characters.').optional(),
  contact: z.string().trim().max(80, 'Keep the contact under 80 characters.').optional(),
})

export type RequestFormValues = z.infer<typeof requestFormSchema>

export const emptyRequestForm: RequestFormValues = {
  description: '',
  factoryId: '',
  quantity: '',
  urgency: 'critical',
  lossPerHour: '',
  line: '',
  contact: '',
}

export interface StagedRequestSummary {
  reference: string
  title: string
  factoryName: string
  partNumber: string
  brand: string | null
  category: string | null
  quantity: number
  urgency: 'critical' | 'high' | 'standard'
  lossPerHour: number
  line: string
  createdAt: string
}
