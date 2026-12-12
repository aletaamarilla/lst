import {Stack, Text, TextInput} from '@sanity/ui'
import {useFormValue, type StringInputProps} from 'sanity'

// Shows the fixed link of a departure's dossier, built from the departure's own key.
// It stores nothing: the site builds /dossier/<key>/ for every published departure.
export function DossierLinkInput(props: StringInputProps) {
  const key = useFormValue([...props.path.slice(0, -1), '_key']) as string | undefined
  if (!key) return null
  const url = `https://www.letsurftogether.com/dossier/${key}/`
  return (
    <Stack gap={2}>
      <TextInput readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
      <Text size={1} muted>
        Funciona cuando el viaje está publicado. Siempre abre el PDF actual de esta fecha, y cuando la fecha pasa lleva a la página de viajes.
      </Text>
    </Stack>
  )
}
