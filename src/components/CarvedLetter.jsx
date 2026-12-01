const LETTERS = {
  A: 'M4 28 12 4 20 28M7 19H17',
  B: 'M5 28V4H12Q20 4 20 10Q20 16 12 16H5M12 16Q21 16 21 22Q21 28 12 28H5',
  C: 'M20 7Q16 3 12 4Q4 5 4 16Q4 27 12 28Q17 29 20 25',
  D: 'M5 28V4H10Q21 4 21 16Q21 28 10 28H5',
  E: 'M20 4H5V28H20M5 16H17',
  F: 'M20 4H5V28M5 16H17',
  G: 'M20 8Q16 3 11 4Q4 5 4 16Q4 27 12 28Q17 29 20 25V17H13',
  H: 'M5 4V28M19 4V28M5 16H19',
  I: 'M6 4H18M12 4V28M6 28H18',
  J: 'M8 4H20M17 4V22Q17 28 11 28Q5 28 4 22',
  K: 'M5 4V28M20 4 5 18M11 13 21 28',
  L: 'M5 4V28H20',
  M: 'M4 28V4L12 19 20 4V28',
  N: 'M5 28V4L19 28V4',
  O: 'M12 4C1 4 1 28 12 28S23 4 12 4Z',
  P: 'M5 28V4H12Q21 4 21 11Q21 18 12 18H5',
  Q: 'M12 4C1 4 1 27 12 27S23 4 12 4ZM14 22 22 30',
  R: 'M5 28V4H12Q21 4 21 11Q21 18 12 18H5M12 18 21 28',
  S: 'M20 7Q16 3 10 4Q3 5 4 11Q5 16 13 17Q21 18 20 23Q19 29 11 28Q6 28 3 25',
  T: 'M3 4H21M12 4V28',
  U: 'M5 4V21Q5 28 12 28Q19 28 19 21V4',
  V: 'M3 4 12 28 21 4',
  W: 'M2 4 6 28 12 14 18 28 22 4',
  X: 'M4 4 20 28M20 4 4 28',
  Y: 'M3 4 12 16 21 4M12 16V28',
  Z: 'M4 4H20L4 28H20',
  0: 'M12 4C1 4 1 28 12 28S23 4 12 4ZM6 25 18 7',
  1: 'M7 9 13 4V28M6 28H20',
  2: 'M4 9Q5 4 12 4Q20 4 20 10Q20 14 14 19L4 28H21',
  3: 'M4 7Q8 3 14 4Q21 5 20 11Q20 16 12 16Q22 16 21 22Q20 29 12 28Q7 28 4 25',
  4: 'M17 28V4L3 21H22',
  5: 'M20 4H6L5 15Q20 11 20 22Q20 29 12 28Q7 28 4 25',
  6: 'M19 6Q15 3 10 5Q4 8 4 20Q4 28 12 28Q20 28 20 21Q20 13 12 14Q7 14 4 19',
  7: 'M3 4H21L9 28',
  8: 'M12 4C1 4 2 16 12 16S23 4 12 4ZM12 16C0 16 1 28 12 28S24 16 12 16Z',
  9: 'M20 14Q17 19 12 18Q4 19 4 11Q4 4 12 4Q20 4 20 12Q20 24 14 27Q9 29 5 26',
}

export default function CarvedLetter({ value, bad }) {
  const path = LETTERS[value]
  return (
    <span className={`wood-carving ${bad ? 'is-bad' : ''}`}>
      {path ? <svg viewBox="0 0 24 34" className="wood-letter" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path className="wood-cut-edge" d={path} pathLength="1" />
        <path className="wood-cut" d={path} pathLength="1" />
        <path className="wood-chisel" d={path} pathLength="1" />
      </svg> : <span className="wood-letter-fallback">{value}</span>}
      <i className="wood-chip wood-chip-one" />
      <i className="wood-chip wood-chip-two" />
      <i className="wood-chip wood-chip-three" />
    </span>
  )
}
