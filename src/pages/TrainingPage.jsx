import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import RegionMap from '../components/RegionMap.jsx'
import regionAssociations from '../data/region-associations.json'
import trainingMap from '../data/training-map.json'
import { useRegions } from '../hooks/useRegions.js'

const modes = ['name', 'flag', 'capital']
const attemptsBeforeHint = 3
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
        <p role="status">Загружаем регионы…</p>
      )}

      {isKnownMode && status === 'error' && (
        <p role="alert">Не удалось загрузить список регионов.</p>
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
  const [hintsEnabled, setHintsEnabled] = useState(true)
  const [wrongAttempts, setWrongAttempts] = useState(0)
  const [hintShown, setHintShown] = useState(false)
  const [hintedCount, setHintedCount] = useState(0)

  const region = questions[questionIndex]
  const association = regionAssociations[region.id]?.[mode]
  const solved = selectedId === region.id
  const isLastQuestion = questionIndex === questions.length - 1
  const roundStarted = questionIndex > 0 || selectedId !== null
  const canShowHint = hintsEnabled && wrongAttempts >= attemptsBeforeHint && !hintShown && !solved
  const hintRegionId = hintShown && !solved ? region.id : null

  function selectRegion(id) {
    if (solved) return

    if (id !== region.id) {
      setWrongAttempts((count) => count + 1)
    } else if (wrongAttempts === 0) {
      setFirstTryCount((count) => count + 1)
    } else if (hintShown) {
      setHintedCount((count) => count + 1)
    }

    setSelectedId(id)
  }

  function nextQuestion() {
    if (isLastQuestion) {
      navigate('/results', {
        state: {
          submissionId: crypto.randomUUID(),
          firstTryCount,
          hintedCount,
          total: questions.length,
          mode,
        },
      })
      return
    }

    setQuestionIndex((index) => index + 1)
    setSelectedId(null)
    setWrongAttempts(0)
    setHintShown(false)
  }

  return (
    <div className="map-layout">
      <div className="training-question" data-mode={mode}>
        <label className="training-hint-setting">
          <input
            type="checkbox"
            checked={hintsEnabled}
            disabled={roundStarted}
            onChange={(event) => setHintsEnabled(event.target.checked)}
          />
          Подсказки в этом раунде
        </label>

        <p className="training-progress">
          Вопрос {questionIndex + 1} из {questions.length}
        </p>

        <Question mode={mode} region={region} />

        <p role="status">
          {selectedId === null && 'Выбери регион на карте.'}
          {selectedId !== null && !solved && 'Неверно. Попробуй ещё раз.'}
          {hintRegionId && ` Жёлтым подсвечен регион «${region.name}».`}
          {solved && `Верно! ${region.name}.`}
        </p>

        {canShowHint && (
          <button
            className="button button-secondary"
            type="button"
            onClick={() => setHintShown(true)}
          >
            Показать регион
          </button>
        )}

        {solved && (
          <>
            <button
              className="button button-primary"
              type="button"
              onClick={nextQuestion}
            >
              {isLastQuestion ? 'Посмотреть результат' : 'Следующий вопрос'}
            </button>

            {association && (
              <>
                <h2>Ассоциация</h2>
                <p>{association}</p>
              </>
            )}
          </>
        )}
      </div>

      <RegionMap
        regions={regions}
        selectedId={selectedId}
        hintRegionId={hintRegionId}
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
