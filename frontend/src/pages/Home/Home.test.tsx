import { screen, waitFor, within } from '@testing-library/react'
import { permissions } from 'env-service-common'
import { HttpResponse, http } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { MASKED_VALUE } from '@/constants'
import { api, fakeApi, fakeConfig, fakeEncrypt, renderApp, resetApp, resetFakeApi, server } from '@/tests'

const ALL = Object.values(permissions.configs)
const READ_ONLY = [permissions.configs.read]

const seed = () =>
  resetFakeApi({
    authsvc: [
      fakeConfig('baseUrlForLinkInEmail', {
        mapValue: { sandbox: 'http://localhost:8000', production: 'https://prod.test' },
      }),
      fakeConfig('DB_PASSWORD', { stringValue: fakeEncrypt('s3cret'), isEncrypted: true }),
      fakeConfig('allowedOrigins', { listValue: ['https://a.test', 'https://b.test'] }),
    ],
    gateway: [fakeConfig('timeout', { stringValue: '30' })],
  })

const openHome = (app = 'authsvc', perms: string[] = ALL) =>
  renderApp(app ? `/home?app=${app}` : '/home', { signedIn: true, permissions: perms })

const table = () => screen.findByRole('table', { name: 'Configurations' })
const row = async (name: string) => (await screen.findByText(name)).closest('tr') as HTMLElement

describe('Home', () => {
  beforeEach(() => {
    resetApp()
    seed()
  })

  it('lists the apps in the dropdown, with how many configurations each has', async () => {
    const { user } = openHome('')
    expect(await screen.findByText('Select one of the 2 apps to see its configurations.')).toBeInTheDocument()

    await user.click(screen.getByLabelText('App'))
    const options = await screen.findAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['authsvc3', 'gateway1'])

    await user.click(options[1]!)
    expect(await screen.findByText('timeout')).toBeInTheDocument()
    expect(window.location.search).toBe('?app=gateway')
  })

  it('lists the configurations of the app in the URL, sorted by name, with values hidden', async () => {
    openHome()
    await table()

    const names = screen
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getAllByRole('cell')[0]!.textContent)
    expect(names).toEqual(['allowedOrigins', 'baseUrlForLinkInEmail', 'DB_PASSWORD'])

    expect(screen.queryByText('s3cret')).not.toBeInTheDocument()
    expect(within(await row('DB_PASSWORD')).getByText(MASKED_VALUE)).toBeInTheDocument()
    // map keys stay visible, their values do not
    expect(screen.getByText('sandbox')).toBeInTheDocument()
    expect(screen.queryByText('http://localhost:8000')).not.toBeInTheDocument()
    expect(screen.getByText('3 configurations')).toBeInTheDocument()
  })

  it('shows the values when asked', async () => {
    const { user } = openHome()
    await table()

    expect(screen.queryByLabelText('Decrypt encrypted values')).not.toBeInTheDocument()
    await user.click(screen.getByLabelText('Show values'))
    // encrypted values as stored, until decrypting is asked for
    expect(screen.getByText(fakeEncrypt('s3cret'))).toBeInTheDocument()
    expect(screen.queryByText('s3cret')).not.toBeInTheDocument()
    expect(screen.getByText('https://b.test')).toBeInTheDocument()
    expect(screen.getByText('http://localhost:8000')).toBeInTheDocument()
  })

  it('decrypts encrypted values through the API when asked', async () => {
    const { user } = openHome()
    await table()
    await user.click(screen.getByLabelText('Show values'))

    await user.click(screen.getByLabelText('Decrypt encrypted values'))
    expect(await screen.findByText('s3cret')).toBeInTheDocument()
    expect(screen.queryByText(fakeEncrypt('s3cret'))).not.toBeInTheDocument()
    expect(screen.getByText('https://b.test')).toBeInTheDocument()

    await user.click(screen.getByLabelText('Decrypt encrypted values'))
    expect(await screen.findByText(fakeEncrypt('s3cret'))).toBeInTheDocument()
  })

  it('offers no decrypting for an app with nothing encrypted', async () => {
    const { user } = openHome('gateway')
    await table()
    await user.click(screen.getByLabelText('Show values'))
    expect(screen.queryByLabelText('Decrypt encrypted values')).not.toBeInTheDocument()
  })

  it('filters by name', async () => {
    const { user } = openHome()
    await table()

    await user.type(screen.getByLabelText('Filter by name'), 'db')
    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByText('1 of 3 configurations')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Filter by name'))
    await user.type(screen.getByLabelText('Filter by name'), 'nothing')
    expect(screen.getByText('No configuration name contains "nothing".')).toBeInTheDocument()
  })

  it('adds a text configuration', async () => {
    const { user } = openHome()
    await table()

    await user.click(screen.getByRole('button', { name: 'Add configuration' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Name/), 'API_KEY')
    await user.type(within(dialog).getByLabelText('Value'), 'abc')
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))

    expect(await screen.findByText('Added API_KEY to authsvc')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(await screen.findByText('API_KEY')).toBeInTheDocument()
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'API_KEY')).toMatchObject({ stringValue: 'abc' })
  })

  it('adds a map configuration, leaving out blank rows', async () => {
    const { user } = openHome()
    await table()

    await user.click(screen.getByRole('button', { name: 'Add configuration' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Name/), 'urls')
    await user.click(within(dialog).getByRole('button', { name: 'Map' }))
    await user.type(within(dialog).getByLabelText('Key 1'), 'sandbox')
    await user.type(within(dialog).getByLabelText('Value 1'), 'http://x')
    await user.click(within(dialog).getByRole('button', { name: 'Add entry' }))
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))

    await screen.findByText('Added urls to authsvc')
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'urls')).toMatchObject({
      stringValue: null,
      mapValue: { sandbox: 'http://x' },
    })
  })

  it('checks the form before sending it', async () => {
    const { user } = openHome()
    await table()

    await user.click(screen.getByRole('button', { name: 'Add configuration' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect(within(dialog).getByText('Name is required')).toBeInTheDocument()
    expect(within(dialog).getByText('Enter a value')).toBeInTheDocument()

    await user.type(within(dialog).getByLabelText(/Name/), 'DB_PASSWORD')
    expect(within(dialog).getByText('This app already has a configuration with this name')).toBeInTheDocument()

    await user.click(within(dialog).getByRole('button', { name: 'Map' }))
    await user.type(within(dialog).getByLabelText('Value 1'), 'no key')
    expect(within(dialog).getByText('Every entry needs a key')).toBeInTheDocument()
  })

  it('edits a configuration, changing its type', async () => {
    const { user } = openHome()
    await user.click(within(await row('DB_PASSWORD')).getByRole('button', { name: 'Edit DB_PASSWORD' }))

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Value')).toHaveValue('s3cret')
    await user.click(within(dialog).getByRole('button', { name: 'List' }))
    await user.type(within(dialog).getByLabelText('Item 1'), 'one')
    await user.click(within(dialog).getByRole('button', { name: 'Add item' }))
    await user.type(within(dialog).getByLabelText('Item 2'), 'two')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await screen.findByText('Saved DB_PASSWORD')
    // still encrypted, so the new values are saved encrypted
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'DB_PASSWORD')).toMatchObject({
      stringValue: null,
      listValue: [fakeEncrypt('one'), fakeEncrypt('two')],
      isEncrypted: true,
    })
  })

  it('marks encrypted configurations, and edits them with their plain values', async () => {
    const { user } = openHome()
    expect(within(await row('DB_PASSWORD')).getByLabelText('Encrypted')).toBeInTheDocument()
    expect(within(await row('allowedOrigins')).queryByLabelText('Encrypted')).not.toBeInTheDocument()

    await user.click(within(await row('DB_PASSWORD')).getByRole('button', { name: 'Edit DB_PASSWORD' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText('Value')).toHaveValue('s3cret')
    const checkbox = within(dialog).getByRole('checkbox', { name: 'Encrypted' })
    expect(checkbox).toBeChecked()
    await user.click(checkbox)
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    await screen.findByText('Saved DB_PASSWORD')
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'DB_PASSWORD')).toMatchObject({
      stringValue: 's3cret',
      isEncrypted: false,
    })
  })

  it('lets a user who may not decrypt replace the values of an encrypted configuration', async () => {
    const { user } = openHome(
      'authsvc',
      ALL.filter((p) => p !== permissions.configs.decrypt),
    )
    await table()
    await user.click(screen.getByLabelText('Show values'))
    expect(screen.queryByLabelText('Decrypt encrypted values')).not.toBeInTheDocument()

    await user.click(within(await row('DB_PASSWORD')).getByRole('button', { name: 'Edit DB_PASSWORD' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/you may not decrypt them/)).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Value')).toHaveValue('')
    expect(within(dialog).getByRole('checkbox', { name: 'Encrypted' })).toBeChecked()

    await user.type(within(dialog).getByLabelText('Value'), 'n3w')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await screen.findByText('Saved DB_PASSWORD')
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'DB_PASSWORD')).toMatchObject({
      stringValue: fakeEncrypt('n3w'),
      isEncrypted: true,
    })
  })

  it('sends a new encrypted configuration with its plain value and the flag', async () => {
    const { user } = openHome()
    await table()

    await user.click(screen.getByRole('button', { name: 'Add configuration' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Name/), 'API_TOKEN')
    await user.type(within(dialog).getByLabelText('Value'), 't0ken')
    await user.click(within(dialog).getByRole('checkbox', { name: 'Encrypted' }))
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))

    await screen.findByText('Added API_TOKEN to authsvc')
    expect(fakeApi.apps.get('authsvc')?.find((c) => c.name === 'API_TOKEN')).toMatchObject({
      stringValue: fakeEncrypt('t0ken'),
      isEncrypted: true,
    })
  })

  it('keeps the dialog open and shows the error when the API refuses', async () => {
    server.use(
      http.put(api('/v2/apps/:appName/configs/:id'), () =>
        HttpResponse.json(
          { data: [], metadata: { responseStatusInfo: { errMsg: 'Something is wrong with it' } } },
          { status: 400 },
        ),
      ),
    )
    const { user } = openHome()
    await user.click(within(await row('DB_PASSWORD')).getByRole('button', { name: 'Edit DB_PASSWORD' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Something is wrong with it')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('deletes a configuration after asking', async () => {
    const { user } = openHome()
    await user.click(within(await row('DB_PASSWORD')).getByRole('button', { name: 'Delete DB_PASSWORD' }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Delete DB_PASSWORD from authsvc? This cannot be undone.')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    await screen.findByText('Deleted DB_PASSWORD from authsvc')
    await waitFor(() => expect(screen.queryByText('DB_PASSWORD')).not.toBeInTheDocument())
    expect(fakeApi.apps.get('authsvc')).toHaveLength(2)
  })

  it('warns that deleting the last configuration removes the app', async () => {
    const { user } = openHome('gateway')
    await user.click(within(await row('timeout')).getByRole('button', { name: 'Delete timeout' }))

    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('It is the last configuration of gateway')
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('gateway has no configurations yet.')).toBeInTheDocument()
    expect(fakeApi.apps.has('gateway')).toBe(false)
  })

  it('creates a new app with its first configuration', async () => {
    const { user } = openHome('')
    await screen.findByText('Select one of the 2 apps to see its configurations.')

    await user.click(screen.getByRole('button', { name: 'New app' }))
    let dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText(/App name/), 'bad name')
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }))
    expect(
      within(dialog).getByText('App name may only contain letters, numbers, hyphens and underscores'),
    ).toBeInTheDocument()

    await user.clear(within(dialog).getByLabelText(/App name/))
    await user.type(within(dialog).getByLabelText(/App name/), 'new-app')
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }))

    dialog = await screen.findByRole('dialog', { name: /Add configuration/ })
    expect(dialog).toHaveTextContent('new-app')
    await user.type(within(dialog).getByLabelText(/Name/), 'FIRST')
    await user.type(within(dialog).getByLabelText('Value'), '1')
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))

    await screen.findByText('Added FIRST to new-app')
    expect(window.location.search).toBe('?app=new-app')
    expect(fakeApi.apps.get('new-app')).toHaveLength(1)
  })

  it('shows no changes to a user who may only read', async () => {
    openHome('authsvc', READ_ONLY)
    await table()

    expect(screen.queryByRole('button', { name: 'Add configuration' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New app' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit / })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Actions' })).not.toBeInTheDocument()
  })

  it('shows nothing to a user who may not read', async () => {
    openHome('authsvc', [])
    expect(await screen.findByText('You do not have permission to view configurations.')).toBeInTheDocument()
  })

  it('sends a signed out user to sign in', async () => {
    renderApp('/home?app=authsvc')
    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument()
  })
})
