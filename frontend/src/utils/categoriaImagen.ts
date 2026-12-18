const imagenesPorArchivo = import.meta.glob<string>(
  '../assets/categorias/*.webp',
  { eager: true, import: 'default' },
)

const imagenesPorSlug = Object.fromEntries(
  Object.entries(imagenesPorArchivo).map(([ruta, imagen]) => [
    ruta.split('/').pop() ?? '',
    imagen,
  ]),
)

const aliasCategoria: Record<string, string> = {
  gasfiteria: 'plomeria',
}

function slugCategoria(nombre: string) {
  return nombre
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function imagenCategoria(
  nombre: string | null | undefined,
  orientacion: 'horizontal' | 'vertical' = 'horizontal',
) {
  const slug = nombre ? slugCategoria(nombre) : ''
  const slugImagen = aliasCategoria[slug] ?? slug
  return (
    imagenesPorSlug[`${slugImagen}-${orientacion}.webp`] ??
    imagenesPorSlug[`otro-${orientacion}.webp`]
  )
}
