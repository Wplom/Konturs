import { useState } from 'react'
import YandexRegionMap from './YandexRegionMap.jsx'
import TrainingResultSave from './TrainingResultSave.jsx'

const populationFormatter = new Intl.NumberFormat('ru-RU')
const attemptsBeforeHint = 3

function shuffleQuestions(questions) {
  const shuffled = [...questions]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(Math.random() * (index + 1))
    const question = shuffled[index]

    shuffled[index] = shuffled[otherIndex]
    shuffled[otherIndex] = question
  }

  return shuffled
}

function createRound(mode, districts, settlements) {
  const questions = mode === 'districts'
    ? districts.map((district) => ({ id: district.id, name: district.properties.name }))
    : settlements

  return {
    submissionId: crypto.randomUUID(),
    mode,
    questions: shuffleQuestions(questions),
    index: 0,
    selectedId: null,
    wrongAttempts: 0,
    hintShown: false,
    firstTryCount: 0,
  }
}

export default function LocalMapActivity({ region, boundary, districts, settlements, fixedMode, renderRoundResult }) {
  const [round, setRound] = useState(() => fixedMode ? createRound(fixedMode, districts, settlements) : null)
  const isTraining = round !== null
  const mode = round?.mode ?? 'overview'
  const bounds = mode === 'cities' ? region.settlementBounds ?? region.bounds : region.bounds
  const currentQuestion = round?.questions[round.index]
  const solved = Boolean(currentQuestion && round.selectedId === currentQuestion.id)
  const hintId = round?.hintShown && !solved ? currentQuestion?.id : null
  const canShowHint = currentQuestion && !solved && !round.hintShown
    && round.wrongAttempts >= attemptsBeforeHint
  const training = round && {
    mode,
    onSelect: selectAnswer,
    selectedId: round.selectedId,
    hintId,
    solved,
    locked: solved || !currentQuestion,
  }
  const modes = [
    { id: 'overview', label: 'Обзор' },
    {
      id: 'cities',
      label: region.includesRuralSettlements ? 'По населённым пунктам' : 'По городам',
      disabled: settlements.length === 0,
    },
    { id: 'districts', label: 'По районам', disabled: districts.length === 0 },
  ]
  const instruction = mode === 'districts'
    ? 'Выбери район или городской округ на карте.'
    : 'Выбери точку на карте.'
  const retryMessage = mode === 'districts'
    ? 'Неверно. Попробуй выбрать другой контур.'
    : 'Неверно. Попробуй другую точку.'
  const hintMessage = mode === 'districts'
    ? 'Жёлтым подсвечен нужный контур.'
    : 'Жёлтым подсвечена нужная точка.'

  function startRound(nextMode) {
    setRound(createRound(nextMode, districts, settlements))
  }

  function changeMode(nextMode) {
    if (nextMode === mode) return

    if (nextMode === 'overview') {
      setRound(null)
      return
    }

    startRound(nextMode)
  }

  function selectAnswer(id) {
    setRound((previous) => {
      const question = previous?.questions[previous.index]
      if (!question || previous.selectedId === question.id) return previous

      const onFirstTry = previous.selectedId === null && id === question.id

      return {
        ...previous,
        selectedId: id,
        wrongAttempts: previous.wrongAttempts + Number(id !== question.id),
        firstTryCount: previous.firstTryCount + Number(onFirstTry),
      }
    })
  }

  function nextQuestion() {
    setRound({
      ...round,
      index: round.index + 1,
      selectedId: null,
      wrongAttempts: 0,
      hintShown: false,
    })
  }

  return (
    <>
      {!fixedMode && <div className="actions" role="group" aria-label="Режим карты">
        {modes.map(({ id, label, disabled }) => (
          <button
            key={id}
            className={mode === id ? 'button button-primary' : 'button button-secondary'}
            type="button"
            aria-pressed={mode === id}
            disabled={disabled}
            onClick={() => changeMode(id)}
          >
            {label}
          </button>
        ))}
      </div>}

      {isTraining && (
        <div className="local-map-round">
          <div aria-live="polite">
            {currentQuestion ? (
              <>
                <p>Вопрос {round.index + 1} из {round.questions.length}</p>
                <h2>Где на карте находится {currentQuestion.name}?</h2>
                <p>
                  {solved && `Верно! Это ${currentQuestion.name}.`}
                  {!solved && (round.selectedId === null ? instruction : retryMessage)}
                  {hintId && ` ${hintMessage}`}
                </p>
              </>
            ) : (
              <>
                <h2>Раунд завершён</h2>
                <p>Найдено с первой попытки — {round.firstTryCount} из {round.questions.length}.</p>
              </>
            )}
          </div>

          {canShowHint && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setRound((previous) => ({ ...previous, hintShown: true }))}
            >
              Подсветить ответ
            </button>
          )}
          {solved && (
            <button className="button button-primary" type="button" onClick={nextQuestion}>
              {round.index === round.questions.length - 1
                ? 'Посмотреть результат'
                : 'Следующий вопрос'}
            </button>
          )}
          {!currentQuestion && (
            renderRoundResult ? renderRoundResult({
              total: round.questions.length,
              firstTryCount: round.firstTryCount,
            }) : <>
              <TrainingResultSave
                key={round.submissionId}
                submissionId={round.submissionId}
                mode={mode}
                regionId={region.id}
                total={round.questions.length}
                firstTryCount={round.firstTryCount}
              />
              <button className="button button-primary" type="button" onClick={() => startRound(mode)}>
                Сыграть ещё раз
              </button>
            </>
          )}
        </div>
      )}

      <YandexRegionMap
        bounds={bounds}
        boundary={boundary}
        districts={districts}
        settlements={settlements}
        training={training}
      />

      {!isTraining && (
        <>
          <h2>{region.includesRuralSettlements ? 'Крупнейшие населённые пункты' : 'Крупнейшие города'}</h2>

          {settlements.length === 0 ? (
            <p>В этом регионе пока нет населённых пунктов для тренировки.</p>
          ) : (
            <>
              <ol>
                {settlements.map((settlement) => (
                  <li key={settlement.id}>
                    {settlement.name} — {populationFormatter.format(settlement.population)} чел.
                  </li>
                ))}
              </ol>
              <ul>
                {region.populationSources.map((source) => (
                  <li key={source.url}><a href={source.url}>{source.label}</a></li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  )
}
