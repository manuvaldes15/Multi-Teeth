# Skills personales — "Razonamiento Fable 5"

Manuales que codifican la metodología de trabajo de Fable 5 para poder seguir el mismo proceso
con cualquier modelo (o a mano). Son **globales**: al estar en `~/.claude/skills/` funcionan en
cualquier proyecto, no solo en uno.

| Skill | Comando | Cuándo usarla |
|---|---|---|
| Chequeo de seguridad | `/security-check` | Antes de exponer/entregar; auditoría de secretos, auth, inyección, dependencias. |
| Arranque del proyecto | `/arranque` | Al iniciar sesión de trabajo o clonar un proyecto: levanta todo verificando capa por capa. |
| Fable Plan | `/fable-plan <idea>` | Antes de construir una mejora o proyecto nuevo: investiga, hace las preguntas correctas y produce plan por fases. |
| Crítica | `/critica <idea>` | Cuando quieres que se cuestione tu idea honestamente en vez de dártela por buena. |
| FIXER | `/fixer <bug>` | Para arreglar bugs con garantía: reproducir → causa raíz → fix → confirmación ANTES/DESPUÉS. |

## El hilo común (si solo recuerdas cinco cosas)

1. **Evidencia sobre intuición** — nada se afirma sin haberlo observado (un arranque verificado, un bug visto fallar y pasar, un hallazgo con archivo:línea).
2. **Leer antes de ejecutar** — el código y la documentación del proyecto responden la mitad de las preguntas; se investiga primero y se pregunta después.
3. **Un cambio a la vez, de abajo hacia arriba** — infraestructura antes que aplicación, causa raíz antes que síntoma, cambio mínimo antes que refactor.
4. **Honestidad sobre cortesía** — se reporta lo que pasó de verdad, incluso cuando es "no pude confirmarlo" o "tu idea tiene este problema".
5. **El alcance se define también por lo que se excluye** — todo plan distingue el mínimo útil de lo que puede esperar.

## Cómo llevarlas a otra máquina

Copia la carpeta completa `~/.claude/skills/` (en Windows: `C:\Users\<usuario>\.claude\skills\`)
a la misma ruta en la otra máquina. También puedes copiar una skill individual dentro de un
repositorio en `.claude/skills/<nombre>/SKILL.md` para que viaje con ese proyecto en git.
