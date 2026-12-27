import type { Block, CollectionConfig, Config, Field, GlobalConfig, Tab } from 'payload'

import { adminLanguage, isHindi, say, sayOne } from './words'

/* The settings of collections and fields have dozens of shapes, so this file works on plain data. */
type Data = Record<string, unknown>

/** Lists, and the places that hold them, are named in the plural. */
const isMany = (data: Data) =>
  data.hasMany === true ||
  ['array', 'blocks', 'tabs', 'group', undefined].includes(data.type as string)

const both = (text: unknown) =>
  typeof text === 'string' && isHindi(text) ? { en: say(text, 'en'), hi: text } : text

const bothOne = (text: unknown) =>
  typeof text === 'string' && isHindi(text) ? { en: sayOne(text), hi: text } : text

function translateLabels(data: Data): Data {
  const next: Data = { ...data }
  if (data.label) next.label = isMany(data) ? both(data.label) : bothOne(data.label)
  if (data.labels) {
    const { singular, plural } = data.labels as Data
    next.labels = { singular: bothOne(singular), plural: both(plural) }
  }
  if (data.admin) {
    const { group, description, placeholder } = data.admin as Data
    next.admin = {
      ...(data.admin as Data),
      ...(group ? { group: both(group) } : {}),
      ...(description ? { description: both(description) } : {}),
      ...(placeholder ? { placeholder: both(placeholder) } : {}),
    }
  }
  return next
}

type Validate = (value: unknown, options: { req?: { i18n?: { language?: string } } }) => unknown

function translateField(field: Data): Data {
  const next = translateLabels(field)
  if (Array.isArray(field.options)) {
    next.options = field.options.map((option) =>
      typeof option === 'object' ? { ...option, label: both(option.label) } : option,
    )
  }
  if (typeof field.validate === 'function') {
    const validate = field.validate as Validate
    next.validate = async (...[value, options]: Parameters<Validate>) => {
      const result = await validate(value, options)
      return typeof result === 'string'
        ? say(result, adminLanguage(options.req?.i18n?.language))
        : result
    }
  }
  return translateChildren(next)
}

function translateChildren(data: Data): Data {
  const next = { ...data }
  for (const key of ['fields', 'tabs', 'blocks']) {
    const children = data[key]
    if (Array.isArray(children)) next[key] = children.map(translateField)
  }
  return next
}

const translate = <T extends CollectionConfig | GlobalConfig | Block | Field | Tab>(item: T): T =>
  translateChildren(translateLabels(item as unknown as Data)) as unknown as T

export const bilingualBlocks = (blocks: Block[]) => blocks.map(translate)
/** The "API" tab is for programmers and would only confuse here. */
const simple = <T extends CollectionConfig | GlobalConfig>(item: T): T => ({
  ...item,
  admin: { ...item.admin, hideAPIURL: true },
})
export const bilingualCollections = (collections: CollectionConfig[]) =>
  collections.map((item) => translate(simple(item)))
export const bilingualGlobals = (globals: GlobalConfig[]) =>
  globals.map((item) => translate(simple(item)))

type AfterError = NonNullable<NonNullable<Config['hooks']>['afterError']>[number]

/** Refusals and warnings from the server, in the language of the person who gets them. */
export const translateErrors: AfterError = ({ req, result }) => {
  const language = adminLanguage(req.i18n?.language)
  const change = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(change)
    if (!value || typeof value !== 'object') return value
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        key === 'message' && typeof item === 'string' ? say(item, language) : change(item),
      ]),
    )
  }
  if (language === 'hi' || !result) return
  return { response: change(result) as typeof result }
}
