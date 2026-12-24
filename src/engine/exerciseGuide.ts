import type { Exercise } from './types'

/**
 * Ficha de técnica por familia de ejercicio (D-119): contenido general de entrenamiento, escrito por mí, sin validar con un profesional ni
 * adaptado a tu cuerpo. No reemplaza a un entrenador: si algo duele (no solo "arde"), pará y cambiá de variante.
 */
export interface Guide {
  /** Cómo hacerlo, en pocos puntos. */
  cues: string[]
  /** Errores que más se ven. */
  mistakes: string[]
  /** Dónde tendrías que sentirlo. */
  feel: string
  /** Si molesta una zona. */
  ifBothers: string
}

export const GUIDES: Record<string, Guide> = {
  press_horizontal: {
    cues: ['Escápulas juntas y abajo, pecho arriba, pies firmes en el piso.', 'Bajá la barra controlada hasta rozar el pecho, con los codos a unos 45–75° del torso.', 'Empujá en línea levemente hacia atrás, sin despegar la cola del banco.'],
    mistakes: ['Rebotar la barra en el pecho.', 'Abrir los codos a 90° (carga de más el hombro).', 'Levantar la cola o los hombros del banco.'],
    feel: 'Pecho, con tríceps y hombro frontal ayudando.',
    ifBothers: 'Si molesta el hombro, probá mancuernas o el press inclinado, y recortá el recorrido abajo.',
  },
  press_inclinado: {
    cues: ['Banco a 30°: más arriba carga más el hombro y menos el pecho.', 'Bajá las mancuernas a la altura de la parte alta del pecho, codos a ~45–75°.', 'Subí juntando levemente las mancuernas, sin chocarlas.'],
    mistakes: ['Banco muy vertical (se vuelve un press de hombros).', 'Dejar caer las mancuernas abajo sin control.', 'Despegar la espalda del banco para empujar.'],
    feel: 'Parte alta del pecho y hombro frontal.',
    ifBothers: 'Si molesta el hombro, bajá la inclinación o pasá a barra/máquina con agarre neutro.',
  },
  aperturas: {
    cues: ['Codos apenas flexionados y fijos: el brazo gira, no empuja.', 'Abrí hasta sentir el estiramiento en el pecho, sin que el hombro se vaya hacia adelante.', 'Cerrá como si abrazaras algo grande y apretá un segundo.'],
    mistakes: ['Flexionar los codos y convertirlo en un press.', 'Bajar más allá de lo que el hombro tolera.', 'Cargar de más y perder el recorrido.'],
    feel: 'Pecho, sobre todo en la parte estirada.',
    ifBothers: 'Si molesta el hombro, recortá el recorrido abierto o bajá el peso.',
  },
  press_vertical: {
    cues: ['Glúteos y abdomen firmes: no arquees la zona lumbar.', 'La barra o las manijas suben pegadas a la cara, sin empujar la cabeza hacia adelante.', 'Terminá con los brazos casi extendidos sobre la cabeza, sin encoger los hombros.'],
    mistakes: ['Arquear la lumbar para empujar.', 'Bajar solo a medias.', 'Mover la cabeza hacia adelante en vez de mover el peso.'],
    feel: 'Hombros (frontal y lateral) y tríceps.',
    ifBothers: 'Si molesta el hombro arriba, probá la máquina con agarre neutro o un press inclinado.',
  },
  remo: {
    cues: ['Pecho y columna firmes: el movimiento sale de los codos, no de la lumbar.', 'Llevá los codos hacia atrás y abajo, juntando las escápulas al final.', 'Volvé controlado, estirando por completo sin soltar la tensión.'],
    mistakes: ['Tirar con impulso del torso.', 'Encoger los hombros hacia las orejas.', 'Recorrido corto: no estirar ni juntar las escápulas.'],
    feel: 'Espalda media (entre las escápulas) y dorsales, con bíceps ayudando.',
    ifBothers: 'Si molesta la lumbar, usá el remo con apoyo de pecho en la camilla.',
  },
  jalon_vertical: {
    cues: ['Sacá pecho y llevá los codos hacia las costillas, no hacia atrás.', 'Tirá hasta la altura de la clavícula; bajá los hombros antes de tirar.', 'Subí controlado hasta estirar los dorsales.'],
    mistakes: ['Echarse muy atrás y tirar con el torso.', 'Tirar con los brazos en vez de con la espalda.', 'Bajar la barra detrás de la nuca.'],
    feel: 'Dorsales (los laterales de la espalda) y bíceps.',
    ifBothers: 'Si molesta el codo o el hombro, cambiá el agarre (neutro o supino) y reducí el recorrido arriba.',
  },
  vuelo_lateral: {
    cues: ['Codos apenas flexionados, levantá hasta la altura de los hombros.', 'Pensá en llevar los codos hacia afuera, no las manos hacia arriba.', 'Bajá lento, sin balancear el cuerpo.'],
    mistakes: ['Usar impulso con todo el cuerpo.', 'Subir más arriba de los hombros encogiéndolos.', 'Demasiado peso: el trapecio hace el trabajo.'],
    feel: 'Cabeza lateral del hombro. Con poco peso y muchas reps rinde más.',
    ifBothers: 'Si molesta el hombro, probá la polea o inclinate levemente hacia el lado de trabajo.',
  },
  delt_posterior: {
    cues: ['Pecho apoyado, codos a la altura de los hombros.', 'Abrí llevando los codos hacia atrás sin encoger los hombros.', 'Pausa breve atrás, volvé lento.'],
    mistakes: ['Tirar con la espalda media en vez del hombro posterior.', 'Mucho peso y recorrido corto.'],
    feel: 'Parte de atrás del hombro.',
    ifBothers: 'Si molesta el hombro, bajá el peso y acortá el recorrido atrás.',
  },
  triceps: {
    cues: ['Codos pegados al cuerpo y quietos: solo se mueve el antebrazo.', 'Extendé por completo abajo y apretá un segundo.', 'Volvé controlado hasta que el antebrazo pase los 90°.'],
    mistakes: ['Despegar los codos y empujar con el cuerpo.', 'Inclinarse hacia adelante de más.', 'Rebotar en el punto más bajo.'],
    feel: 'Tríceps, sobre todo cerca de la extensión completa.',
    ifBothers: 'Si molesta el codo, probá agarre con cuerda o un press cerrado con menos peso.',
  },
  biceps: {
    cues: ['Codos quietos (o apenas delante del cuerpo): la mano sube, el hombro no.', 'Subí hasta apretar arriba y bajá lento, estirando abajo.', 'En el curl inclinado, dejá los brazos colgar para estirar bien el bíceps.'],
    mistakes: ['Balancear el torso para subir el peso.', 'Bajar solo a medias.', 'Mover los codos hacia adelante y atrás.'],
    feel: 'Bíceps, con antebrazo ayudando.',
    ifBothers: 'Si molesta la muñeca o el codo, probá la barra EZ, agarre neutro o la polea.',
  },
  sentadilla: {
    cues: ['Pies al ancho de los hombros, puntas levemente abiertas; las rodillas siguen la línea de los pies.', 'Bajá controlado, con el tronco firme, hasta la profundidad que tu cadera y tobillos permitan sin que se redondee la zona lumbar.', 'Subí empujando el piso con todo el pie.'],
    mistakes: ['Que las rodillas colapsen hacia adentro.', 'Despegar los talones o la cola del respaldo.', 'Bajar sin control y rebotar abajo.'],
    feel: 'Cuádriceps y glúteos.',
    ifBothers: 'Si molesta la rodilla, probá la prensa o acortá el recorrido; si es la lumbar, usá la máquina con respaldo.',
  },
  prensa: {
    cues: ['Espalda y cola apoyadas durante todo el movimiento.', 'Bajá hasta donde no se despegue la cola del respaldo.', 'Empujá con todo el pie, sin trabar las rodillas arriba.'],
    mistakes: ['Despegar la cola del asiento (la lumbar se redondea).', 'Bloquear las rodillas de golpe.', 'Rebotar abajo con carga alta.'],
    feel: 'Cuádriceps y glúteos. Pies más abajo: más cuádriceps; más arriba: más glúteos.',
    ifBothers: 'Si molesta la rodilla, subí un poco los pies o acortá el recorrido.',
  },
  curl_femoral: {
    cues: ['Ajustá la máquina para que la rodilla quede en línea con el eje.', 'Flexioná hasta el máximo y volvé lento, estirando abajo.', 'Cadera pegada al asiento, sin levantarla.'],
    mistakes: ['Levantar la cadera para ayudarse.', 'Recorrido corto.', 'Soltar la carga abajo en vez de bajarla.'],
    feel: 'Parte de atrás del muslo (isquios).',
    ifBothers: 'Si calambra el isquio, bajá el peso y descansá un poco más entre series.',
  },
  extension_cuadriceps: {
    cues: ['Ajustá el respaldo para que la rodilla quede en el eje de la máquina.', 'Extendé arriba y apretá un segundo sin trabar de golpe.', 'Bajá lento: el negativo es parte del trabajo.'],
    mistakes: ['Dar un envión para subir.', 'Rebotar abajo.', 'Cargar tanto que se despega la cadera.'],
    feel: 'Cuádriceps, sobre todo el recto femoral arriba.',
    ifBothers: 'Si molesta la rodilla, usá menos peso o limitá los últimos grados abajo.',
  },
  gemelos: {
    cues: ['Bajá hasta estirar bien el gemelo, con una pausa abajo.', 'Subí lo más alto que puedas, apretando arriba.', 'Sin rebote: el tendón no tiene que hacer el trabajo.'],
    mistakes: ['Hacerlo rápido y con recorrido corto.', 'Rebotar abajo.', 'Mucho peso y pocas reps parciales.'],
    feel: 'Gemelos; con las rodillas extendidas trabaja más el gastrocnemio.',
    ifBothers: 'Si molesta el tendón de Aquiles, bajá el peso y sumá una pausa abajo.',
  },
  bisagra_cadera: {
    cues: ['Rodillas apenas flexionadas y fijas: el movimiento es llevar la cadera hacia atrás.', 'La barra roza los muslos todo el recorrido; espalda neutra, pecho arriba.', 'Bajá hasta sentir el estiramiento en los isquios (a la mitad de la tibia, más o menos) y volvé empujando la cadera adelante.'],
    mistakes: ['Redondear la espalda.', 'Flexionar de más las rodillas y convertirlo en sentadilla.', 'Alejar la barra del cuerpo.'],
    feel: 'Isquios y glúteos; la espalda baja trabaja para mantenerse firme.',
    ifBothers: 'Si molesta la lumbar, bajá el peso o el recorrido, o usá el curl femoral para los isquios.',
  },
  puente_gluteo: {
    cues: ['Espalda alta apoyada y mentón hacia el pecho; pies a la altura de las rodillas cuando llegás arriba.', 'Empujá con los talones y subí la cadera hasta alinear tronco y muslos.', 'Apretá los glúteos un segundo arriba y bajá controlado.'],
    mistakes: ['Arquear la lumbar para subir más.', 'Pies muy lejos o muy cerca (se carga el isquio o la rodilla).', 'Subir con un envión.'],
    feel: 'Glúteos; los isquios ayudan.',
    ifBothers: 'Si molesta la lumbar, no subas tanto y priorizá apretar el glúteo en vez de empujar más alto.',
  },
  extension_cadera: {
    cues: ['Ajustá el apoyo para que quede bajo la cadera y puedas doblar por ahí.', 'Bajá con la espalda recta hasta sentir el estiramiento en los isquios.', 'Subí hasta alinear el cuerpo, sin pasarte arriba.'],
    mistakes: ['Hiperextender la lumbar arriba.', 'Balancearse con envión.', 'Cargar tanto que se redondea la espalda abajo.'],
    feel: 'Glúteos e isquios; la espalda baja trabaja para sostener.',
    ifBothers: 'Si molesta la lumbar, subí solo hasta alinear el cuerpo, usá menos carga o reemplazalo por curl femoral.',
  },
  unilateral_pierna: {
    cues: ['Torso erguido o apenas inclinado, paso largo y estable.', 'Bajá hasta que la rodilla de atrás casi roce el piso, con la delantera sobre el pie.', 'Empujá con todo el pie delantero para subir.'],
    mistakes: ['Paso muy corto: la rodilla pasa mucho de los dedos.', 'Perder el equilibrio por apurarse.', 'Meter la rodilla hacia adentro.'],
    feel: 'Cuádriceps y glúteos de la pierna delantera.',
    ifBothers: 'Si molesta la rodilla, probá la prensa o la sentadilla hack con menos peso.',
  },
}

/** La ficha de un ejercicio por su familia; null si no hay (ejercicios propios con otra familia, cardio). */
export function guideFor(ex: Pick<Exercise, 'family' | 'cardio'>): Guide | null {
  return ex.cardio ? null : GUIDES[ex.family] ?? null
}
