const localMapRegionIds = [
  'tatarstan',
  'ru-ark',
  'ru-nen',
  'ru-psk',
  'ru-ngr',
  'ru-tve',
  'ru-smo',
  'ru-vla',
  'ru-iva',
  'ru-kos',
  'ru-mur',
  'ru-pri',
  'ru-amu',
  'ru-bel',
  'ru-bry',
  'ru-vgg',
  'ru-ast',
  'ru-alt',
  'ru-vor',
  'ru-yev',
  'ru-zab',
  'ru-irk',
  
]

export function hasLocalMap(regionId) {
  return localMapRegionIds.includes(regionId)
}
