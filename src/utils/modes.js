export const modes = [
  {
    id: 'name',
    title: 'По названию',
    description: 'Прочитай название и найди регион на карте.',
  },
  {
    id: 'flag',
    title: 'По флагу',
    description: 'Узнай регион по его флагу.',
  },
  {
    id: 'capital',
    title: 'По административному центру',
    description: 'Определи, к какому региону относится город.',
  },
  {
    id: 'local',
    title: 'Города и районы',
    description: 'Выбери регион в каталоге и найди его города и районы на карте.',
    to: '/regions',
    icon: 'capital',
  },
];
