// Літера, вирізана на дошці: шрифт заголовків, темний проріз зі світлим краєм і три тріски.
export default function CarvedLetter({ value }) {
  return (
    <span className="wood-carving">
      <span className="wood-letter-fallback">{value}</span>
      <i className="wood-chip wood-chip-one" />
      <i className="wood-chip wood-chip-two" />
      <i className="wood-chip wood-chip-three" />
    </span>
  )
}
