import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import RegionMap from '../components/RegionMap.jsx'
import trainingMap from '../data/training-map.json'
import { useRegions } from '../hooks/useRegions.js'

const modes = ['name', 'flag', 'capital']
const mappedRegionIds = new Set(trainingMap.shapes.map((shape) => shape.id))

function shuffleRegions(regions) {
  const shuffled = [...regions]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(Math.random() * (index + 1))
    const region = shuffled[index]

    shuffled[index] = shuffled[otherIndex]
    shuffled[otherIndex] = region
  }

  return shuffled
}

export default function TrainingPage() {
  const { mode } = useParams()
  const { regions, status } = useRegions()
  const isKnownMode = modes.includes(mode)

  const roundRegions = regions.filter((region) =>
    mappedRegionIds.has(region.id) && (mode !== 'flag' || region.flag),
  )

  return (
    <section>
      <h1>Тренировка</h1>

      {!isKnownMode && <p>Такой режим не найден.</p>}

      {isKnownMode && status === 'loading' && (
        <p >Загружаем регионы…</p>
      )}

      {isKnownMode && status === 'error' && (
        <p>Не удалось загрузить список регионов.</p>
      )}

      {isKnownMode && status === 'ready' && roundRegions.length === 0 && (
        <p>Для этого режима пока нет регионов на карте.</p>
      )}

      {isKnownMode && status === 'ready' && roundRegions.length > 0 && (
        <TrainingRound key={mode} mode={mode} regions={roundRegions} />
      )}

      <p><Link to="/play">Все режимы</Link></p>
    </section>
  )
}

function TrainingRound({ mode, regions }) {
  const navigate = useNavigate()
  const [questions] = useState(() => shuffleRegions(regions))
  const [questionIndex, setQuestionIndex] = useState(0)
  const [selectedId, setSelectedId] = useState(null)
  const [firstTryCount, setFirstTryCount] = useState(0)

  const region = questions[questionIndex]
  const solved = selectedId === region.id
  const isLastQuestion = questionIndex === questions.length - 1

  function selectRegion(id) {
    if (solved) return

    if (selectedId === null && id === region.id) {
      setFirstTryCount((count) => count + 1)
    }

    setSelectedId(id)
  }

  function nextQuestion() {
    if (isLastQuestion) {
      navigate('/results', {
        state: { firstTryCount, total: questions.length, mode },
      })
      return
    }

    setQuestionIndex((index) => index + 1)
    setSelectedId(null)
  }

  return (
    <div className="map-layout">
      <div className="training-question">
        <p className="training-progress">
          Вопрос {questionIndex + 1} из {questions.length}
        </p>

        <Question mode={mode} region={region} />

        <p >
          {selectedId === null && 'Выбери регион на карте.'}
          {selectedId !== null && !solved && 'Неверно. Попробуй ещё раз.'}
          {solved && `Верно! ${region.name}.`}
        </p>

        {solved && (
          <>
            <h2>Ассоциация</h2>
            <p>{region.association}</p>

            <button
              className="button button-primary"
              type="button"
              onClick={nextQuestion}
            >
              {isLastQuestion ? 'Посмотреть результат' : 'Следующий вопрос'}
            </button>
          </>
        )}
      </div>

      <RegionMap
        regions={regions}
        selectedId={selectedId}
        solved={solved}
        onSelect={selectRegion}
      />
    </div>
  )
}

function Question({ mode, region }) {
  if (mode === 'name') {
    return <h2>Где на карте находится {region.name}?</h2>
  }

  if (mode === 'capital') {
    return <h2>Административный центр какого региона — {region.capital}?</h2>
  }

  return (
    <>
      <h2>Какому региону принадлежит этот флаг?</h2>
      <img
        src={import.meta.env.BASE_URL + region.flag}
        alt="Флаг из задания"
        width={240}
      />
    </>
  )
}