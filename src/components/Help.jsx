import { startTour } from './Tour.jsx'

// Кнопка «?» під темою: ще раз показує знайомство з головним екраном.
// Видно її лише там, де є знайомство (головний екран відкритої історії), див. index.css.
export default function Help() {
  return (
    <button type="button" className="home-help" onClick={startTour} aria-label="Підказки" title="Підказки">?</button>
  )
}
