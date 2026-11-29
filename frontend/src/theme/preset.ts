import Aura from '@primeuix/themes/aura'
import { definePreset } from '@primeuix/themes'

const pacific = {
  '50': '#e8f4f8',
  '100': '#c5e5ee',
  '200': '#96d0e0',
  '300': '#5fb3cb',
  '400': '#2e94b2',
  '500': '#0f7da0',
  '600': '#006d8f',
  '700': '#005c78',
  '800': '#07495f',
  '900': '#0a3a4b',
  '950': '#052733',
}

const ctaOrange = {
  '50': '#fef4ea',
  '100': '#fde6cd',
  '200': '#fbca9b',
  '300': '#f9ac63',
  '400': '#f49038',
  '500': '#f28c28',
  '600': '#d96f14',
  '700': '#b45311',
  '800': '#8f4012',
  '900': '#743612',
  '950': '#401c07',
}

const surface = {
  '0': '#ffffff',
  '50': '#f7f9fa',
  '100': '#eef2f4',
  '200': '#dfe5e8',
  '300': '#cbd4da',
  '400': '#a9b6bf',
  '500': '#8897a2',
  '600': '#667781',
  '700': '#4c5b66',
  '800': '#33414b',
  '900': '#172a35',
  '950': '#0d1b23',
}

const turquoise = {
  '50': '#e4fafa',
  '100': '#bef1f1',
  '200': '#8ee5e5',
  '300': '#52d4d4',
  '400': '#1fc2c2',
  '500': '#00a6a6',
  '600': '#008c8c',
  '700': '#067070',
  '800': '#0a5858',
  '900': '#0b4848',
  '950': '#032c2c',
}

const warnButton = {
  background: '{orange.500}',
  hoverBackground: '{orange.600}',
  activeBackground: '{orange.700}',
  borderColor: '{orange.500}',
  hoverBorderColor: '{orange.600}',
  activeBorderColor: '{orange.700}',
  color: '#ffffff',
  hoverColor: '#ffffff',
  activeColor: '#ffffff',
}

const secondaryButton = {
  background: 'light-dark({surface.100}, {surface.800})',
  hoverBackground: 'light-dark({surface.200}, {surface.700})',
  activeBackground: 'light-dark({surface.300}, {surface.600})',
  borderColor: 'light-dark({surface.200}, {surface.700})',
  hoverBorderColor: 'light-dark({surface.300}, {surface.600})',
  activeBorderColor: 'light-dark({surface.300}, {surface.600})',
  color: 'light-dark({surface.800}, {surface.50})',
  hoverColor: 'light-dark({surface.900}, {surface.0})',
  activeColor: 'light-dark({surface.900}, {surface.0})',
}

const outlinedSecondaryButton = {
  hoverBackground: 'light-dark({surface.50}, {surface.800})',
  activeBackground: 'light-dark({surface.100}, {surface.700})',
  borderColor: 'light-dark({surface.300}, {surface.600})',
  color: 'light-dark({surface.700}, {surface.100})',
}

const darkSurface = {
  '0': '#ffffff',
  '50': '#eef2f4',
  '100': '#dfe5e8',
  '200': '#cbd4da',
  '300': '#a9b6bf',
  '400': '#8897a2',
  '500': '#667781',
  '600': '#4c5b66',
  '700': '#2d4657',
  '800': '#1d3341',
  '900': '#172a35',
  '950': '#0d1c26',
}

export const MantaPreset = definePreset(Aura, {
  primitive: {
    orange: ctaOrange,
    teal: turquoise,
    borderRadius: {
      none: '0',
      xs: '4px',
      sm: '6px',
      md: '8px',
      lg: '10px',
      xl: '14px',
    },
  },
  semantic: {
    transitionDuration: '0.15s',
    colorScheme: {
      light: {
        surface,
        content: {
          borderColor: '{surface.200}',
        },
        formField: {
          borderColor: '{surface.300}',
          hoverBorderColor: '{surface.400}',
        },
      },
      dark: {
        surface: darkSurface,
        content: {
          background: '{surface.900}',
          borderColor: '{surface.700}',
        },
        formField: {
          background: '{surface.950}',
          borderColor: '{surface.700}',
          hoverBorderColor: '{surface.600}',
        },
        overlay: {
          popover: { background: '{surface.900}', borderColor: '{surface.700}' },
          modal: { background: '{surface.900}', borderColor: '{surface.700}' },
          select: { background: '{surface.900}', borderColor: '{surface.700}' },
        },
      },
    },
    primary: {
      ...pacific,
      color: '{primary.600}',
      contrastColor: '#ffffff',
      hoverColor: '{primary.700}',
      activeColor: '{primary.800}',
    },
    formField: {
      focusBorderColor: '{teal.500}',
      floatLabelFocusColor: '{teal.600}',
      focusRing: {
        color: '{teal.300}',
      },
    },
  },
  components: {
    card: {
      root: {
        borderRadius: '{border.radius.xl}',
        shadow: '0 1px 2px 0 rgb(13 27 35 / 0.05), 0 0 0 1px light-dark(rgb(13 27 35 / 0.06), rgb(255 255 255 / 0.06))',
      },
      body: {
        padding: '1.5rem',
        gap: '0.75rem',
      },
      title: {
        fontSize: '1.0625rem',
        fontWeight: '600',
      },
    },
    dialog: {
      root: {
        borderRadius: '{border.radius.xl}',
        shadow: '0 24px 48px -12px rgb(13 27 35 / 0.25)',
      },
      header: {
        padding: '1.25rem 1.5rem 0.75rem',
      },
      title: {
        fontSize: '1.125rem',
        fontWeight: '600',
      },
      content: {
        padding: '0 1.5rem 1.25rem',
      },
      footer: {
        padding: '0 1.5rem 1.25rem',
        gap: '0.5rem',
      },
    },
    datatable: {
      headerCell: {
        background: 'light-dark({surface.50}, {surface.950})',
        color: '{text.muted.color}',
        padding: '0.75rem 1rem',
      },
      bodyCell: {
        padding: '0.875rem 1rem',
      },
      row: {
        hoverBackground: 'light-dark({surface.50}, {surface.800})',
      },
    },
    paginator: {
      root: {
        padding: '0.75rem 0.5rem 0',
      },
    },
    menu: {
      root: {
        borderRadius: '{border.radius.lg}',
      },
      item: {
        padding: '0.55rem 0.75rem',
      },
    },
    popover: {
      root: {
        borderRadius: '{border.radius.lg}',
      },
    },
    breadcrumb: {
      root: {
        padding: '0',
        background: 'transparent',
      },
    },
    tag: {
      root: {
        fontSize: '0.75rem',
        fontWeight: '600',
        padding: '0.2rem 0.55rem',
        borderRadius: '{border.radius.sm}',
      },
      secondary: {
        background: 'light-dark(#e8f4f8, #07495f)',
        color: 'light-dark(#07495f, #e8f4f8)',
      },
      warn: {
        background: 'light-dark(#fef4ea, #743612)',
        color: 'light-dark(#8f4012, #fef4ea)',
      },
    },
    button: {
      root: {
        warn: warnButton,
        secondary: secondaryButton,
      },
      outlined: {
        secondary: outlinedSecondaryButton,
      },
    },
    inputtext: {
      root: {
        placeholderColor: 'light-dark(#4c5b66, #a9b6bf)',
      },
    },
  },
})