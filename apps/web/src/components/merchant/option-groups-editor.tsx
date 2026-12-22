import { ArrowDownIcon } from '@phosphor-icons/react/dist/csr/ArrowDown'
import { ArrowUpIcon } from '@phosphor-icons/react/dist/csr/ArrowUp'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash'
import { MAX_GROUP_OPTIONS, MAX_OPTION_GROUPS } from '@patisco/shared'
import type { FormErrors } from '../../lib/form-errors'
import { moveItem, newGroup, newOption, type GroupForm, type OptionForm } from '../../lib/product-form'
import { Field } from '../field'
import { buttonClass, iconButtonClass } from '../ui'
import { MoneyField } from './money-field'
import { SwitchField } from './switch'

interface EditorProps {
  groups: GroupForm[]
  errors: FormErrors
  onChange: (groups: GroupForm[]) => void
}

const digits = (text: string) => text.replace(/\D/g, '').slice(0, 2)

/** A regra escrita como o cliente vai ler, para conferir enquanto se preenche. */
function ruleText({ min_select, max_select }: GroupForm): string {
  const min = Number(min_select)
  const max = Number(max_select)
  if (min_select === '' || max_select === '' || max < 1 || max < min) return 'Preencha o mínimo e o máximo.'
  if (min === 0) return `Opcional: o cliente escolhe até ${max}.`
  return min === max ? `Obrigatório: o cliente escolhe ${min}.` : `Obrigatório: o cliente escolhe de ${min} a ${max}.`
}

export function OptionGroupsEditor({ groups, errors, onChange }: EditorProps) {
  const replace = (index: number, patch: Partial<GroupForm>) => {
    onChange(groups.map((group, at) => (at === index ? { ...group, ...patch } : group)))
  }
  return (
    <div>
      <ol className="divide-y divide-line border-y border-line empty:hidden">
        {groups.map((group, index) => {
          const path = `option_groups.${index}`
          const title = group.name.trim() || `Grupo ${index + 1}`
          return (
            <li key={group.key}>
              <fieldset className="min-w-0 py-5">
                <legend className="sr-only">{title}</legend>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="min-w-0 truncate text-title font-semibold" aria-hidden="true">
                    {title}
                  </h3>
                  <RowActions
                    name={title}
                    index={index}
                    count={groups.length}
                    onMove={(to) => {
                      onChange(moveItem(groups, index, to))
                    }}
                    onRemove={() => {
                      onChange(groups.filter((_, at) => at !== index))
                    }}
                  />
                </div>
                <div className="mt-2 space-y-4">
                  <Field
                    label="Nome do grupo"
                    name={`${path}.name`}
                    placeholder="Tamanho, sabor, adicionais"
                    autoComplete="off"
                    maxLength={80}
                    value={group.name}
                    error={errors[`${path}.name`]}
                    onValue={(name) => {
                      replace(index, { name })
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label="Mínimo"
                      name={`${path}.min_select`}
                      inputMode="numeric"
                      autoComplete="off"
                      value={group.min_select}
                      error={errors[`${path}.min_select`]}
                      onValue={(text) => {
                        replace(index, { min_select: digits(text) })
                      }}
                    />
                    <Field
                      label="Máximo"
                      name={`${path}.max_select`}
                      inputMode="numeric"
                      autoComplete="off"
                      value={group.max_select}
                      error={errors[`${path}.max_select`]}
                      onValue={(text) => {
                        replace(index, { max_select: digits(text) })
                      }}
                    />
                  </div>
                  <p className="tabular text-label text-muted">{ruleText(group)}</p>
                  <OptionList
                    path={`${path}.options`}
                    options={group.options}
                    errors={errors}
                    onChange={(options) => {
                      replace(index, { options })
                    }}
                  />
                </div>
              </fieldset>
            </li>
          )
        })}
      </ol>
      {groups.length < MAX_OPTION_GROUPS ? (
        <button
          type="button"
          className={`${buttonClass('secondary')} mt-4`}
          onClick={() => {
            onChange([...groups, newGroup()])
          }}
        >
          <PlusIcon size={20} aria-hidden="true" />
          Adicionar grupo
        </button>
      ) : (
        <p className="mt-4 text-label text-muted">Você chegou ao limite de {MAX_OPTION_GROUPS} grupos.</p>
      )}
    </div>
  )
}

interface OptionListProps {
  path: string
  options: OptionForm[]
  errors: FormErrors
  onChange: (options: OptionForm[]) => void
}

function OptionList({ path, options, errors, onChange }: OptionListProps) {
  const error = errors[path]
  const replace = (index: number, patch: Partial<OptionForm>) => {
    onChange(options.map((option, at) => (at === index ? { ...option, ...patch } : option)))
  }
  return (
    <div className="rounded-md bg-surface-2 p-3">
      <ol className="space-y-5" aria-label="Opções">
        {options.map((option, index) => {
          const name = option.name.trim() || `Opção ${index + 1}`
          return (
            <li key={option.key}>
              <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_160px]">
                <Field
                  label={`Opção ${index + 1}`}
                  name={`${path}.${index}.name`}
                  autoComplete="off"
                  maxLength={80}
                  value={option.name}
                  error={errors[`${path}.${index}.name`]}
                  onValue={(text) => {
                    replace(index, { name: text })
                  }}
                />
                <MoneyField
                  label="Acréscimo"
                  name={`${path}.${index}.price_delta_cents`}
                  cents={option.price_delta_cents}
                  error={errors[`${path}.${index}.price_delta_cents`]}
                  onCents={(price_delta_cents) => {
                    replace(index, { price_delta_cents })
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-3">
                <SwitchField
                  name={`${path}.${index}.is_active`}
                  label={option.is_active ? 'Disponível' : 'Em falta'}
                  checked={option.is_active}
                  onChange={(is_active) => {
                    replace(index, { is_active })
                  }}
                />
                <RowActions
                  name={name}
                  index={index}
                  count={options.length}
                  onMove={(to) => {
                    onChange(moveItem(options, index, to))
                  }}
                  onRemove={() => {
                    onChange(options.filter((_, at) => at !== index))
                  }}
                />
              </div>
            </li>
          )
        })}
      </ol>
      {error && (
        <p data-error tabIndex={-1} className="mt-3 text-label font-medium text-danger">
          {error}
        </p>
      )}
      {options.length < MAX_GROUP_OPTIONS && (
        <button
          type="button"
          className={`${buttonClass('secondary')} mt-4 w-full`}
          onClick={() => {
            onChange([...options, newOption()])
          }}
        >
          <PlusIcon size={20} aria-hidden="true" />
          Adicionar opção
        </button>
      )}
    </div>
  )
}

interface RowActionsProps {
  name: string
  index: number
  count: number
  onMove: (to: number) => void
  onRemove: () => void
}

/** Botões em vez de arraste: servem ao dedo, ao teclado e ao leitor de tela. */
function RowActions({ name, index, count, onMove, onRemove }: RowActionsProps) {
  const first = index === 0
  const last = index === count - 1
  const look = `${iconButtonClass} aria-disabled:text-muted aria-disabled:opacity-40`
  return (
    <div className="flex shrink-0">
      {count > 1 && (
        <>
          <button
            type="button"
            className={look}
            aria-label={`Subir ${name}`}
            aria-disabled={first}
            onClick={() => {
              if (!first) onMove(index - 1)
            }}
          >
            <ArrowUpIcon size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={look}
            aria-label={`Descer ${name}`}
            aria-disabled={last}
            onClick={() => {
              if (!last) onMove(index + 1)
            }}
          >
            <ArrowDownIcon size={20} aria-hidden="true" />
          </button>
        </>
      )}
      <button type="button" className={look} aria-label={`Remover ${name}`} onClick={onRemove}>
        <TrashIcon size={20} aria-hidden="true" />
      </button>
    </div>
  )
}
