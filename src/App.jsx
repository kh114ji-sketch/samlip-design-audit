import React, { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'samlip-design-audit-v1';
const CSV_NEW_LINE = String.fromCharCode(13, 10);
const CSV_BOM = String.fromCharCode(65279);

const AUDIT_ITEMS = [
  { id: 1, category: '브랜드 체계', item: '브랜드 아이덴티티 일관성', guide: '로고, 컬러, 서체, 그래픽 요소가 브랜드 가이드에 맞는가' },
  { id: 2, category: '패키지 전면', item: '제품명 가독성', guide: '소비자가 3초 안에 제품명을 인지할 수 있는가' },
  { id: 3, category: '패키지 전면', item: '정보 위계', guide: '브랜드명, 제품명, 맛, 원료, USP의 우선순위가 명확한가' },
  { id: 4, category: '라인업 관리', item: '맛·카테고리 구분', guide: '동일 라인업 안에서 맛, 종류, 카테고리가 명확히 구분되는가' },
  { id: 5, category: '매대 경쟁력', item: '시인성 및 경쟁사 차별성', guide: '실제 진열 환경에서 경쟁 제품 대비 눈에 띄는가' },
  { id: 6, category: '매대 경쟁력', item: '브랜드 블록 형성', guide: '매대에서 동일 브랜드 제품들이 시각적으로 묶여 보이는가' },
  { id: 7, category: '이미지 품질', item: '제품 사진 및 색감', guide: '맛, 식감, 신선함이 잘 표현되고 실제 제품과 색감 차이가 크지 않은가' },
  { id: 8, category: '카피·문구', item: '문구 이해도 및 오탈자', guide: '제품 설명이 쉽고 명확하며 오탈자가 없는가' },
  { id: 9, category: '표시사항', item: '필수 표시 및 법적 리스크', guide: '원재료, 영양성분, 알레르기, 인증 표기가 적합한가' },
  { id: 10, category: '인쇄 품질', item: '컬러, 핀 맞춤, 재질, 후가공', guide: '디자인 의도가 실제 인쇄물에서 정확히 구현되었는가' }
];

const INITIAL_PRODUCTS = [
  {
    id: 1,
    date: '2026-04-30',
    channel: '편의점',
    store: 'CU 강남권역',
    brand: '삼립',
    name: '제품 A',
    scores: [5, 4, 4, 4, 5, 4, 4, 5, 5, 4],
    memo: '제품명 가독성과 매대 시인성이 우수해 우수사례 후보.',
    action: '우수사례 자산화',
    status: '완료',
    images: []
  },
  {
    id: 2,
    date: '2026-04-30',
    channel: '대형마트',
    store: '이마트 주요점',
    brand: '삼립',
    name: '제품 B',
    scores: [3, 2, 3, 3, 2, 3, 4, 4, 5, 4],
    memo: '매대에서 제품명과 USP가 약함. 전면 정보 위계 개선 필요.',
    action: '차기 리뉴얼 반영',
    status: '진행중',
    images: []
  },
  {
    id: 3,
    date: '2026-04-30',
    channel: '편의점',
    store: 'GS25 주요점',
    brand: '시티델리',
    name: '제품 C',
    scores: [4, 4, 3, 4, 4, 5, 4, 4, 4, 4],
    memo: '브랜드 블록 형성 우수. 정보 위계만 일부 정리 필요.',
    action: '운영 유지',
    status: '완료',
    images: []
  }
];

function todayText() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return yyyy + '-' + mm + '-' + dd;
}

function createEmptyForm() {
  return {
    date: todayText(),
    channel: '편의점',
    store: '',
    brand: '삼립',
    name: '',
    scores: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3],
    memo: '',
    action: '',
    status: '미완료',
    images: []
  };
}

function calcTotal(scores) {
  if (!Array.isArray(scores)) return 0;
  return scores.reduce((sum, score) => sum + Number(score || 0), 0);
}

function calcGrade(total) {
  const safeTotal = Number(total || 0);
  if (safeTotal >= 45) return 'S';
  if (safeTotal >= 40) return 'A';
  if (safeTotal >= 35) return 'B';
  if (safeTotal >= 30) return 'C';
  return 'D';
}

function calcJudgement(grade) {
  if (grade === 'S') return '우수사례';
  if (grade === 'A') return '양호';
  if (grade === 'B') return '보완필요';
  if (grade === 'C') return '개선우선';
  return '긴급개선';
}

function enrichProduct(product) {
  const scores = Array.isArray(product.scores) ? product.scores : [];
  const total = calcTotal(scores);
  const grade = calcGrade(total);
  return {
    ...product,
    scores,
    total,
    grade,
    judgement: calcJudgement(grade),
    average: Number((total / AUDIT_ITEMS.length).toFixed(1)),
    images: Array.isArray(product.images) ? product.images : []
  };
}

function removeProductById(products, id) {
  return products.filter((product) => String(product.id) !== String(id));
}

function escapeCsv(value) {
  return '"' + String(value ?? '').replace(/"/g, '""') + '"';
}

function buildCsv(products) {
  const headers = [
    '점검일', '채널', '매장', '브랜드', '제품명',
    ...AUDIT_ITEMS.map((item) => item.item),
    '총점', '평균', '등급', '판정', '개선메모', '조치', '상태', '현장 이미지 수', '현장 이미지 파일명'
  ];
  const rows = products.map((product) => {
    const images = Array.isArray(product.images) ? product.images : [];
    return [
      product.date, product.channel, product.store, product.brand, product.name,
      ...product.scores,
      product.total, product.average, product.grade, product.judgement,
      product.memo, product.action, product.status,
      images.length,
      images.map((image) => image.name).join(' | ')
    ];
  });
  return [headers, ...rows].map((row) => row.map(escapeCsv).join(',')).join(CSV_NEW_LINE);
}

function makeCsvFileName() {
  const compactDate = todayText().replaceAll('-', '');
  return 'samlip-design-audit-' + compactDate + '.csv';
}

function sanitizeProductsForStorage(products) {
  return products.map((product) => ({
    ...product,
    images: Array.isArray(product.images)
      ? product.images.map((image) => ({ id: image.id, name: image.name, size: image.size, url: '' }))
      : []
  }));
}

function loadProducts() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return INITIAL_PRODUCTS;
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : INITIAL_PRODUCTS;
  } catch {
    return INITIAL_PRODUCTS;
  }
}

function runSelfTests() {
  const testProduct = enrichProduct({
    id: 99,
    date: '2026-04-30',
    channel: '편의점',
    store: '테스트점',
    brand: '삼립',
    name: '테스트 제품',
    scores: [5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    memo: '',
    action: '',
    status: '완료',
    images: [{ id: 'img-1', name: 'shelf.jpg', size: 100, url: '' }]
  });
  return [
    { name: '총점 계산: 10개 점수 합산', pass: calcTotal([5, 4, 4, 4, 5, 4, 4, 5, 5, 4]) === 44 },
    { name: '등급 계산: 45점 이상은 S', pass: calcGrade(45) === 'S' && calcGrade(50) === 'S' },
    { name: '등급 계산: 40~44점은 A', pass: calcGrade(40) === 'A' && calcGrade(44) === 'A' },
    { name: '등급 계산: 35~39점은 B', pass: calcGrade(35) === 'B' && calcGrade(39) === 'B' },
    { name: '등급 계산: 30~34점은 C', pass: calcGrade(30) === 'C' && calcGrade(34) === 'C' },
    { name: '등급 계산: 29점 이하는 D', pass: calcGrade(29) === 'D' && calcGrade(0) === 'D' },
    { name: '판정 계산: S는 우수사례, D는 긴급개선', pass: calcJudgement('S') === '우수사례' && calcJudgement('D') === '긴급개선' },
    { name: 'CSV escape: 따옴표를 안전하게 이스케이프', pass: escapeCsv('제품 "A"') === '"제품 ""A"""' },
    { name: '제품 보강: 이미지 배열이 유지됨', pass: testProduct.images.length === 1 && testProduct.total === 50 && testProduct.grade === 'S' },
    { name: 'CSV 생성: 이미지 파일명 컬럼 포함', pass: buildCsv([testProduct]).includes('shelf.jpg') },
    { name: 'CSV 생성: 줄바꿈은 엑셀 호환 CRLF 사용', pass: buildCsv([testProduct]).indexOf(CSV_NEW_LINE) > -1 },
    { name: '삭제 테스트: ID 기준으로 제품 제외 가능', pass: removeProductById(INITIAL_PRODUCTS, 1).length === INITIAL_PRODUCTS.length - 1 },
    { name: '삭제 테스트: 문자열 ID로 전달되어도 삭제 가능', pass: removeProductById(INITIAL_PRODUCTS, '1').length === INITIAL_PRODUCTS.length - 1 },
    { name: '파일명 생성: CSV 확장자 포함', pass: makeCsvFileName().endsWith('.csv') },
    { name: 'CSV BOM 생성: UTF-8 BOM 길이 확인', pass: CSV_BOM.length === 1 }
  ];
}

export default function App() {
  const [products, setProducts] = useState(loadProducts);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(createEmptyForm());
  const [csvMessage, setCsvMessage] = useState('');
  const [deleteMessage, setDeleteMessage] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeProductsForStorage(products)));
  }, [products]);

  const enriched = useMemo(() => products.map(enrichProduct), [products]);
  const filtered = useMemo(() => {
    const targetQuery = query.toLowerCase();
    return enriched.filter((product) => {
      const target = (product.brand + ' ' + product.name + ' ' + product.channel + ' ' + product.store).toLowerCase();
      return target.includes(targetQuery);
    });
  }, [enriched, query]);

  const summary = useMemo(() => {
    const count = enriched.length || 1;
    const avg = Number((enriched.reduce((sum, product) => sum + product.total, 0) / count).toFixed(1));
    const best = [...enriched].sort((a, b) => b.total - a.total).slice(0, 3);
    const needs = [...enriched].sort((a, b) => a.total - b.total).slice(0, 3);
    const riskCount = enriched.filter((product) => product.grade === 'C' || product.grade === 'D').length;
    const itemAverages = AUDIT_ITEMS.map((item, index) => {
      const value = enriched.reduce((sum, product) => sum + Number(product.scores[index] || 0), 0) / count;
      return { ...item, value: Number(value.toFixed(1)) };
    });
    return { avg, best, needs, riskCount, itemAverages };
  }, [enriched]);

  const tests = useMemo(runSelfTests, []);

  function updateForm(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function updateScore(index, value) {
    setForm((prev) => {
      const nextScores = [...prev.scores];
      nextScores[index] = Number(value);
      return { ...prev, scores: nextScores };
    });
  }

  function addProduct() {
    if (!form.name.trim()) {
      setDeleteMessage('제품명을 입력해 주세요.');
      return;
    }
    setProducts((prev) => [{ ...form, id: Date.now(), scores: form.scores.map(Number) }, ...prev]);
    setForm(createEmptyForm());
    setActiveTab('products');
    setDeleteMessage('평가 데이터를 저장했습니다.');
  }

  function requestDelete(product) {
    setPendingDelete(product);
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    setProducts((prev) => removeProductById(prev, pendingDelete.id));
    setDeleteMessage((pendingDelete.name || '선택 제품') + ' 평가 데이터를 삭제했습니다.');
    setPendingDelete(null);
  }

  async function copyCsvToClipboard(csv) {
    if (!navigator.clipboard || !navigator.clipboard.writeText) return false;
    try {
      await navigator.clipboard.writeText(csv);
      return true;
    } catch {
      return false;
    }
  }

  async function exportCsv() {
    const csv = buildCsv(enriched);
    const fileName = makeCsvFileName();
    setCsvMessage('');
    try {
      const blob = new Blob([CSV_BOM + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setCsvMessage('CSV 파일 내보내기를 실행했습니다. 아이폰에서는 파일 앱 또는 Safari 다운로드 항목을 확인해 주세요.');
      return;
    } catch {
      const copied = await copyCsvToClipboard(csv);
      setCsvMessage(copied ? 'CSV 다운로드가 제한되어 내용을 클립보드에 복사했습니다.' : '현재 브라우저에서 CSV 내보내기가 제한되었습니다.');
    }
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <p className="eyebrow">SPC SAMLIP DESIGN OFFICE</p>
          <h1>삼립 유통채널 디자인 Audit</h1>
        </div>
        <div className="headerActions">
          <button className="button secondary" onClick={exportCsv}>CSV 내보내기</button>
          <button className="button primary" onClick={() => setActiveTab('input')}>제품 점검 입력</button>
        </div>
      </header>

      <main className="container">
        {csvMessage ? <div className="notice blue">{csvMessage}</div> : null}
        {deleteMessage ? <div className="notice green">{deleteMessage}</div> : null}

        <nav className="tabs">
          {[
            ['dashboard', '대시보드'],
            ['input', '현장 입력'],
            ['products', '제품별 평가'],
            ['items', '항목별 취약점'],
            ['guide', '운영 기준'],
            ['tests', '테스트']
          ].map(([id, label]) => (
            <button key={id} className={activeTab === id ? 'tab active' : 'tab'} onClick={() => setActiveTab(id)}>{label}</button>
          ))}
        </nav>

        {activeTab === 'dashboard' && <Dashboard summary={summary} count={enriched.length} />}
        {activeTab === 'input' && <InputPanel form={form} updateForm={updateForm} updateScore={updateScore} setForm={setForm} addProduct={addProduct} />}
        {activeTab === 'products' && <ProductsPanel products={filtered} query={query} setQuery={setQuery} requestDelete={requestDelete} />}
        {activeTab === 'items' && <ItemsPanel items={summary.itemAverages} />}
        {activeTab === 'guide' && <GuidePanel />}
        {activeTab === 'tests' && <TestsPanel tests={tests} />}
      </main>

      {pendingDelete ? <DeleteModal product={pendingDelete} onCancel={() => setPendingDelete(null)} onConfirm={confirmDelete} /> : null}
    </div>
  );
}

function Dashboard({ summary, count }) {
  const excellentCount = summary.best.filter((product) => product.grade === 'S' || product.grade === 'A').length;
  return (
    <section className="stack">
      <div className="metrics">
        <Metric title="점검 제품 수" value={count + '개'} caption="월간 Audit 대상" />
        <Metric title="평균 점수" value={summary.avg + '/50'} caption="10개 항목 합산" />
        <Metric title="개선 우선" value={summary.riskCount + '개'} caption="C/D 등급 제품" />
        <Metric title="우수 후보" value={excellentCount + '개'} caption="S/A 등급 제품" />
      </div>
      <div className="twoCols">
        <Card title="우수 디자인 사례 TOP 3">{summary.best.map((p, i) => <RankRow key={p.id} product={p} rank={i + 1} />)}</Card>
        <Card title="개선 필요 제품 TOP 3">{summary.needs.map((p, i) => <RankRow key={p.id} product={p} rank={i + 1} danger />)}</Card>
      </div>
      <Card title="항목별 평균 점수">
        <div className="itemGrid">
          {summary.itemAverages.map((item) => <AverageItem key={item.id} item={item} />)}
        </div>
      </Card>
    </section>
  );
}

function InputPanel({ form, updateForm, updateScore, setForm, addProduct }) {
  return (
    <Card title="현장 점검 입력">
      <div className="formGrid">
        <Input label="점검일" value={form.date} onChange={(v) => updateForm('date', v)} />
        <Select label="유통채널" value={form.channel} options={['편의점', '대형마트', '슈퍼마켓', '온라인', '수출 매장', '기타']} onChange={(v) => updateForm('channel', v)} />
        <Input label="매장명" value={form.store} onChange={(v) => updateForm('store', v)} />
        <Input label="브랜드명" value={form.brand} onChange={(v) => updateForm('brand', v)} />
        <Input label="제품명" value={form.name} onChange={(v) => updateForm('name', v)} />
        <Select label="진행 상태" value={form.status} options={['미완료', '진행중', '완료', '보류']} onChange={(v) => updateForm('status', v)} />
      </div>
      <ImageUploader images={form.images} onChange={(images) => updateForm('images', images)} />
      <div className="scoreGrid">
        {AUDIT_ITEMS.map((audit, index) => (
          <div key={audit.id} className="scoreCard">
            <div className="scoreHeader"><div><small>{audit.category}</small><strong>{audit.id}. {audit.item}</strong><p>{audit.guide}</p></div><b>{form.scores[index]}점</b></div>
            <input type="range" min="1" max="5" value={form.scores[index]} onChange={(e) => updateScore(index, e.target.value)} />
            <div className="rangeLabels"><span>1 심각</span><span>3 보완</span><span>5 우수</span></div>
          </div>
        ))}
      </div>
      <div className="formGrid two">
        <Textarea label="개선 메모" value={form.memo} onChange={(v) => updateForm('memo', v)} />
        <Textarea label="조치 방향" value={form.action} onChange={(v) => updateForm('action', v)} />
      </div>
      <div className="right"><button className="button primary" onClick={addProduct}>평가 저장</button></div>
    </Card>
  );
}

function ProductsPanel({ products, query, setQuery, requestDelete }) {
  return (
    <section className="stack">
      <input className="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="브랜드, 제품명, 채널, 매장 검색" />
      <div className="tableWrap">
        <table>
          <thead><tr><th>제품</th><th>채널/매장</th><th>현장 이미지</th><th>총점</th><th>등급</th><th>판정</th><th>개선 메모</th><th>상태</th><th>관리</th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td><strong>{product.name}</strong><br /><small>{product.brand}</small></td>
                <td>{product.channel}<br /><small>{product.store}</small></td>
                <td><Thumbnails images={product.images} /></td>
                <td><strong>{product.total}/50</strong></td>
                <td><Grade grade={product.grade} /></td>
                <td>{product.judgement}</td>
                <td>{product.memo}</td>
                <td>{product.status}</td>
                <td><button className="deleteBtn" onClick={() => requestDelete(product)}>삭제</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ItemsPanel({ items }) {
  return <div className="itemGrid">{[...items].sort((a, b) => a.value - b.value).map((item) => <AverageItem key={item.id} item={item} detail />)}</div>;
}

function GuidePanel() {
  return (
    <div className="twoCols">
      <Card title="등급 기준"><List items={['45~50점: S등급 / 우수사례', '40~44점: A등급 / 양호', '35~39점: B등급 / 보완필요', '30~34점: C등급 / 개선우선', '29점 이하: D등급 / 긴급개선']} /></Card>
      <Card title="상·개선 운영 원칙"><List items={['상은 개인 포상이 아니라 우수 디자인 사례로 자산화', '벌은 책임 추궁이 아니라 개선 과제로 전환', '표시사항·법적 리스크 2점 이하는 즉시 유관부서 확인', '반복 이슈는 디자인 가이드라인 개정 항목으로 등록', '다음 Audit에서 개선 반영 여부를 재점검']} /></Card>
    </div>
  );
}

function TestsPanel({ tests }) {
  return <Card title="계산 로직 테스트"><div className="testList">{tests.map((t) => <div key={t.name} className="testRow"><span>{t.name}</span><b className={t.pass ? 'pass' : 'fail'}>{t.pass ? 'PASS' : 'FAIL'}</b></div>)}</div></Card>;
}

function ImageUploader({ images, onChange }) {
  const safeImages = Array.isArray(images) ? images : [];
  function handleFiles(event) {
    const files = Array.from(event.target.files || []);
    const nextImages = files.map((file) => ({ id: file.name + '-' + file.size + '-' + file.lastModified, name: file.name, size: file.size, url: URL.createObjectURL(file) }));
    onChange([...safeImages, ...nextImages]);
    event.target.value = '';
  }
  function removeImage(id) {
    onChange(safeImages.filter((image) => image.id !== id));
  }
  return (
    <div className="uploader">
      <div><strong>현장 이미지 첨부</strong><p>제품 정면, 측면, 매대 전체, 경쟁 제품 비교컷을 첨부하세요.</p></div>
      <label className="uploadBtn">이미지 선택<input type="file" accept="image/*" multiple onChange={handleFiles} /></label>
      {safeImages.length ? <div className="thumbGrid">{safeImages.map((image) => <div className="thumb" key={image.id}>{image.url ? <img src={image.url} alt={image.name} /> : <div className="thumbMissing">이미지</div>}<p>{image.name}</p><button onClick={() => removeImage(image.id)}>삭제</button></div>)}</div> : <div className="empty">아직 첨부된 현장 이미지가 없습니다.</div>}
    </div>
  );
}

function Thumbnails({ images }) {
  const safeImages = Array.isArray(images) ? images : [];
  if (!safeImages.length) return <small>미첨부</small>;
  return <div className="miniThumbs">{safeImages.slice(0, 3).map((image, i) => image.url ? <img key={image.id || i} src={image.url} alt={image.name} /> : <span key={image.id || i}>IMG</span>)}<small>{safeImages.length}장</small></div>;
}

function DeleteModal({ product, onCancel, onConfirm }) {
  return (
    <div className="modalBackdrop">
      <div className="modal">
        <small>Delete</small>
        <h2>평가 데이터를 삭제할까요?</h2>
        <p><strong>{product.name}</strong> 제품의 점검 점수, 메모, 첨부 이미지 기록이 현재 화면에서 삭제됩니다.</p>
        <div className="modalActions"><button onClick={onCancel}>취소</button><button className="danger" onClick={onConfirm}>삭제 실행</button></div>
      </div>
    </div>
  );
}

function Metric({ title, value, caption }) {
  return <div className="card metric"><p>{title}</p><strong>{value}</strong><small>{caption}</small></div>;
}
function Card({ title, children }) {
  return <section className="card">{title ? <h2>{title}</h2> : null}{children}</section>;
}
function RankRow({ product, rank, danger }) {
  return <div className="rankRow"><span className={danger ? 'rank danger' : 'rank'}>{rank}</span><div><strong>{product.name}</strong><small>{product.brand} · {product.channel}</small></div><div className="rankScore"><strong>{product.total}/50</strong><Grade grade={product.grade} /></div></div>;
}
function AverageItem({ item, detail }) {
  const weak = item.value < 3.5;
  const width = Math.max(0, Math.min(100, (item.value / 5) * 100));
  return <div className="averageItem"><div><small>{item.category}</small><strong>{item.item}</strong><b className={weak ? 'weak' : ''}>{item.value}/5</b></div><div className="bar"><span style={{ width: width + '%' }} /></div>{detail ? <p>{weak ? '개선 우선 항목입니다. 다음 리뉴얼 가이드 개정 대상으로 검토하세요.' : item.guide}</p> : null}</div>;
}
function Grade({ grade }) {
  return <span className={'grade grade' + grade}>{grade}</span>;
}
function Input({ label, value, onChange }) {
  return <label><span>{label}</span><input value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}
function Select({ label, value, options, onChange }) {
  return <label><span>{label}</span><select value={value} onChange={(e) => onChange(e.target.value)}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}
function Textarea({ label, value, onChange }) {
  return <label><span>{label}</span><textarea value={value} onChange={(e) => onChange(e.target.value)} rows={4} /></label>;
}
function List({ items }) {
  return <div className="list">{items.map((item, index) => <p key={item}><b>{index + 1}</b>{item}</p>)}</div>;
}
