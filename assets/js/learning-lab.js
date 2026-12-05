(() => {
  'use strict';
  const root = document.getElementById('learning-lab');
  if (!root) return;
  const KEY = 'eng.learningLab.v1';
  let data = {version:1, attempts:[], questions:[]};
  let storageWarning = '';
  let savedSnapshot = null;
  try {
    const saved = localStorage.getItem(KEY);
    savedSnapshot = saved;
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.version !== 1 || !Array.isArray(parsed.attempts) || !Array.isArray(parsed.questions) ||
          !parsed.questions.every(q => typeof q.text === 'string' && typeof q.done === 'boolean') ||
          !parsed.attempts.every(a => typeof a.at === 'string' && Number.isFinite(a.elapsedMs) && ['yes','partial','no'].includes(a.result))) throw new Error('schema');
      data = parsed;
    }
  } catch (_) { storageWarning = '저장 기록을 읽지 못했습니다. 기존 저장값은 유지됩니다. 이번 기록은 내보내기로 보관하세요.'; }
  let writable = !storageWarning;
  function save() {
    if (!writable) return false;
    try {
      if(localStorage.getItem(KEY)!==savedSnapshot) {
        storageWarning='다른 탭에서 기록이 변경되어 덮어쓰기를 멈췄습니다. 이번 기록을 내보낸 뒤 새로고침하세요.'; writable=false; return false;
      }
      savedSnapshot=JSON.stringify(data);localStorage.setItem(KEY, savedSnapshot);return true;
    }
    catch (_) { storageWarning = '브라우저 저장이 불가능합니다. 이번 기록은 화면에서 유지되며 내보내기로 보관할 수 있습니다.'; writable = false; return false; }
  }
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const prompts = [
    {kind:'Retrieval · 디자인 회의', prompt:'새 온보딩 안이 다음 단계를 더 명확하게 만들 것 같다고 말하세요.', answer:'I think this would make the next step clearer.'},
    {kind:'Variation · 상황 전환', prompt:'주말 여행지를 고릅니다. 기차가 더 편할 것 같다는 의견을 말하세요.', answer:'I think the train would be more convenient.'},
    {kind:'Variation · 태도 전환', prompt:'이 안이 준비됐다는 의견에 동의하지 않습니다. 자신의 판단으로 부드럽게 말하세요.', answer:'I don’t think this version is ready yet.'},
    {kind:'Transfer · 새로운 상황', prompt:'가족 일정 때문에 회의 시간을 옮겨야 합니다. 시간을 더 확보할 수 있을 것 같다는 제안을 말하세요.', answer:'I think we could move the meeting to give us more time.'}
  ];
  const turns = ['Which version do you prefer, and why?', 'We have limited time. What could we simplify?', 'How would that help someone using this for the first time?'];
  let mode = 0, task = 0, started = null, firstWord = null, elapsed = null, revealed = false, turn = 0, conversationStart = null;
  let transcript = [], budgetStart = Date.now();
  root.innerHTML = `<p class="lab-kicker">30분 기본 배분 · 개념 5 / 시각화 5 / 인출·변형 10 / 대화 10분</p>
    <nav class="lab-nav" aria-label="학습 모드">${['Analysis · 이해','Training · 인출','Conversation · 대화','Review · 복기'].map((s,i)=>`<button type="button" data-mode="${i}">${s}</button>`).join('')}</nav>
    <p id="lab-status" role="status"></p><section class="lab-panel" id="lab-panel" aria-label="현재 학습 모드"></section>
    <details id="question-archive"><summary>Question Archive · 질문 보관함</summary><label for="lab-question">훈련 후 검토할 질문</label><textarea id="lab-question" maxlength="2000"></textarea><button type="button" id="save-question">질문 보관</button><ul id="lab-questions"></ul></details>
    <button type="button" id="lab-export">학습 기록 JSON 내보내기</button><p class="lab-note">브라우저별 로컬 기록입니다. 음성 녹음·자동 채점·AI 대화는 제공하지 않습니다. 다른 기기와 자동 동기화되지 않습니다.</p>`;
  const panel = root.querySelector('#lab-panel'), status = root.querySelector('#lab-status');
  function message(s) { status.textContent = [s, storageWarning].filter(Boolean).join(' '); }
  function questions() {
    root.querySelector('#lab-questions').innerHTML = data.questions.map((q,i)=>`<li>${esc(q.text)} <button type="button" data-question="${i}">${q.done?'다시 검토':'검토 완료'}</button></li>`).join('') || '<li>보관된 질문이 없습니다.</li>';
  }
  function budget() {
    const left = Math.max(0, 300 - Math.floor((Date.now()-budgetStart)/1000));
    const el = root.querySelector('#budget');
    if (el) el.textContent = left ? `핵심 설명 예산 ${Math.floor(left/60)}분 ${left%60}초` : '5분이 지났습니다. 질문은 보관하고 발화로 이동해보세요.';
  }
  function analysis() {
    panel.innerHTML = `<p class="lab-kicker">01 Concept → 02 Mental Model → 03 Contrast → 04 Component → 05 Examples</p><h2>의견의 출처와 예상 효과</h2><p id="budget"></p>
      <p><strong>최소 이해:</strong> 내 판단이라는 표지를 먼저 붙이고, 어떤 대상이 어떻게 달라지는지 말한다.</p>
      <div class="lab-chain" aria-label="화자 관점에서 대상의 결과 상태로 이어지는 구조"><span>I think<br>내 판단</span><span>this would make<br>예상하는 변화</span><span>the next step<br>대상</span><span>clearer<br>결과 상태</span></div>
      <p>한국어의 ‘이러면 다음 단계가 더 명확해질 것 같아요’와 비교해, 이 영어 표현은 판단의 출처를 앞에서 명시한다. 언어 전체의 고정된 사고방식으로 일반화하지 않는다.</p>
      <dl><dt>Primitive</dt><dd>think: 판단하다 / clear: 분명한</dd><dt>Component</dt><dd>I think + [판단 내용]</dd><dt>Slot</dt><dd>[대상] + would make + [영향받는 것] + [상태]</dd><dt>Instance / Context</dt><dd>I think this would make the next step clearer. — 검증 전 디자인 리뷰</dd></dl>
      <details><summary>Contrast Matrix · Variant의 의미와 태도</summary><ul><li><strong>I think…</strong>: 현재 내 판단. 언제나 자신 없다는 뜻은 아니다.</li><li><strong>I don’t think…</strong>: 뒤 판단에 동의하지 않음. ‘아무 생각이 없다’와 구별한다.</li><li><strong>I thought…</strong>: 이전 판단. 맥락에 따라 지금 달라졌음을 암시하지만 필수 의미는 아니다.</li><li><strong>I was thinking…</strong>: 생각하던 과정 또는 조심스러운 제안의 도입. 시제만으로 공손함이 보장되지는 않는다.</li><li><strong>I think we might…</strong>: 가능한 선택을 열어두는 판단.</li><li><strong>It makes… / It would make…</strong>: 효과를 단정하는 진술 / 가정한 상황의 예상 효과.</li></ul></details>
      <p>예문: I think we need more time. / I think this approach is better. / I think we should reconsider this.</p>
      <p><strong>Principle</strong> 결과 상태 구조 · <strong>Convention</strong> go with = 선택하다 · <strong>Exception</strong> think → thought</p>
      <button type="button" class="lab-primary" data-mode="1">이 정도 이해로 말해보기</button>`;
    budget();
  }
  function training() {
    const p = prompts[task];
    panel.innerHTML = `<p class="lab-kicker">06 Retrieval → 07 Variation · ${task+1}/${prompts.length}</p><h2>정답을 가리고 먼저 말하기</h2><p>${esc(p.kind)}</p><div class="lab-card"><p>${esc(p.prompt)}</p></div>
    <label for="lab-limit">발화 시작 목표 (강제 종료하지 않음)</label><select id="lab-limit"><option value="0">제한 없음</option><option value="15">15초</option><option value="10">10초</option><option value="5">5초</option></select>
    <div class="lab-actions"><button type="button" id="attempt-start">상황 확인 · 측정 시작</button><button type="button" id="first-word" disabled>첫 말 시작</button><button type="button" id="attempt-end" disabled>발화 마침</button></div><p id="attempt-clock" role="status"></p>
    <button type="button" id="reveal" disabled>말해본 뒤 예시 확인</button><div id="model-answer" hidden></div>
    <div id="self-report" hidden><label for="understanding">구조를 설명할 수 있었나요? (자기 보고)</label><select id="understanding"><option value="unknown">판단 보류</option><option value="yes">예</option><option value="no">아직 어려움</option></select>
    <label for="result">예시와 단어가 달라도 의미를 전달했나요? (자기 보고)</label><select id="result"><option value="">선택하세요</option><option value="yes">전달함</option><option value="partial">부분적으로 전달함</option><option value="no">전달하지 못함</option></select>
    <label for="bottleneck">막힌 주된 이유</label><select id="bottleneck"><option value="unknown">판단 보류</option><option value="none">막히지 않음</option><option value="concept">의미·구조 이해 부족</option><option value="retrieval">표현이 떠오르지 않음</option><option value="monitoring">문법을 검토하다 지연</option></select><button type="button" id="save-attempt">기록하고 다음 상황</button></div>`;
  }
  function conversation() {
    panel.innerHTML = `<p class="lab-kicker">08 Simulation · Analysis Lock</p><h2>디자인 리뷰 · 대화 연습</h2><p>고정된 동료 질문 3개에 소리 내어 답하세요. 중간 교정은 제공하지 않습니다. 짧은 답도 괜찮습니다. 답변은 선택적으로 메모할 수 있습니다.</p><div class="lab-card"><strong>동료</strong><p id="partner">${esc(turns[turn])}</p></div><label for="conversation-note">내 답변 메모 (선택)</label><textarea id="conversation-note" maxlength="4000"></textarea><button type="button" id="next-turn">${turn===2?'대화 마치고 복기':'답변 완료 · 다음 질문'}</button><p>질문이 생기면 아래 보관함에 남기고 대화를 이어가세요. 상세 설명은 복기에서 다시 확인합니다.</p>`;
    root.querySelector('#conversation-note').value = transcript[turn] || '';
    conversationStart = conversationStart || Date.now();
  }
  function review() {
    const attempts = data.attempts;
    const latencies = attempts.filter(a=>Number.isFinite(a.latencyMs));
    const slow = attempts.filter(a=>a.understanding==='yes' && a.latencyMs>10000);
    const due = attempts.length ? attempts.at(-1).due : null;
    const avg = latencies.length ? Math.round(latencies.reduce((n,a)=>n+a.latencyMs,0)/latencies.length/100)/10 : null;
    panel.innerHTML = `<p class="lab-kicker">09 Feedback → 10 Review</p><h2>복기와 다음 인출</h2><div class="lab-stats"><div class="lab-card"><strong>${attempts.length}회</strong><p>저장한 인출 시도</p></div><div class="lab-card"><strong>${avg===null?'미측정':avg+'초'}</strong><p>첫 말 버튼까지 평균 ${latencies.length}건 · 음성 측정 아님</p></div><div class="lab-card"><strong>${due?esc(new Date(due).toLocaleDateString('ko-KR')):'아직 없음'}</strong><p>다음 복습 · ${due && Date.parse(due)<=Date.now()?'복습할 시간입니다':'예정'}</p></div></div>
    <p><strong>Skill Gap:</strong> ${slow.length ? `이해했다고 보고했지만 시작이 10초를 넘은 기록 ${slow.length}건. 인출·과잉 검토 원인을 다음 세션에서 확인하세요.` : '이해와 발화 속도의 격차를 확정할 기록이 부족합니다.'} 10초는 개인화 전 임시 기준이며 진단이 아닙니다.</p>
    <p><strong>다음 30분 제안:</strong> ${slow.length>=3?'개념 3 / 시각화 3 / 인출 12 / 대화 12분. 같은 구조를 짧게 다시 말해보세요.':'개념 5 / 시각화 5 / 인출 10 / 대화 10분. 이해한 설명은 건너뛰어도 됩니다.'} 자동 변경하지 않고 제안만 합니다.</p>
    <details><summary>측정 범위와 미측정 지표</summary><p>개념 이해·의미 전달은 자기 보고입니다. 인출 속도는 수동 버튼으로 측정한 대리 지표입니다. 구조 인식·정확도·유창성·응용·전이·의사소통 효과의 객관 점수는 미측정입니다. 장기 유지율은 지연 인출이 누적된 후 비교합니다. 녹음이나 교사 평가 없이 점수를 채우지 않습니다.</p></details>
    <h3>내 발화 복기</h3>${transcript.length?transcript.map((t,i)=>`<p><strong>${esc(turns[i])}</strong><br>${esc(t || '메모 없음 · 소리 내어 답변')}</p>`).join(''):'<p>이 세션에서 대화를 마친 뒤 답변 메모가 여기에 표시됩니다.</p>'}
    <p>의견 → 근거 → 사용자 효과가 전달됐는지 확인하세요. “I think this is clearer.”로 짧게 전달한 뒤 이유 한 문장을 붙여도 됩니다. 문법 의문은 보관함에서 한 개만 선택해 검토하세요.</p>
    <details><summary>오류 원인별 재훈련</summary><p>이해 부족: make / 대상 / 상태로 다시 나누기. 인출 실패: 같은 의미로 대상을 3번 바꿔 말하기. 과잉 검토: I think…로 먼저 시작하고 짧게 끝내기. 의미 전달 실패: 상대가 결정에 필요한 정보를 한 문장으로 추가하기. 이는 자기 점검 안내이며 발화 자동 분석이 아닙니다.</p></details>
    <h3>최근 인출 기록</h3><ul>${attempts.slice(-8).reverse().map(a=>`<li>${esc(new Date(a.at).toLocaleString('ko-KR'))} · ${esc(a.kind)} · ${a.revealed?'예시 확인 후 자기 평가':'예시 미확인'} · ${esc({yes:'전달함',partial:'부분 전달',no:'전달 어려움'}[a.result])} · ${esc({unknown:'원인 판단 보류',none:'막히지 않음',concept:'이해 부족',retrieval:'인출 실패',monitoring:'문법 검토 지연'}[a.bottleneck] || '원인 미기록')}</li>`).join('') || '<li>기록이 없습니다. 인출 모드에서 첫 시도를 남겨보세요.</li>'}</ul><button type="button" class="lab-primary" data-mode="1">정답 없이 다시 인출</button>`;
  }
  function render() {
    const reference=document.getElementById('analysis-reference');
    if(reference)reference.hidden=mode===1 || mode===2;
    root.querySelectorAll('.lab-nav button').forEach((b,i)=>{ if(i===mode)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current'); });
    [analysis,training,conversation,review][mode]();
    message('');
  }
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode!==undefined) {
      if(mode===2) transcript[turn]=root.querySelector('#conversation-note').value;
      mode=Number(b.dataset.mode);
      if(mode===1) {started=null;firstWord=null;elapsed=null;revealed=false;}
      render(); panel.setAttribute('tabindex','-1'); panel.focus(); return;
    }
    if (b.dataset.question!==undefined) { const q=data.questions[Number(b.dataset.question)];q.done=!q.done;save();questions();message('질문 상태를 변경했습니다.');return; }
    switch(b.id) {
      case 'save-question': {
        const input=root.querySelector('#lab-question'); if(!input.value.trim()) {message('보관할 질문을 입력하세요.');return;}
        data.questions.push({text:input.value.trim(),at:new Date().toISOString(),done:false});save();input.value='';questions();message('질문을 보관했습니다. 발화를 이어가세요.');break;
      }
      case 'attempt-start': started=performance.now();firstWord=null;elapsed=null;revealed=false;b.disabled=true;root.querySelector('#first-word').disabled=false;root.querySelector('#attempt-end').disabled=false;break;
      case 'first-word': firstWord=performance.now()-started;b.disabled=true;break;
      case 'attempt-end': elapsed=performance.now()-started;b.disabled=true;root.querySelector('#first-word').disabled=true;root.querySelector('#reveal').disabled=false;root.querySelector('#self-report').hidden=false;break;
      case 'reveal': revealed=true;root.querySelector('#model-answer').hidden=false;root.querySelector('#model-answer').textContent='가능한 예시: '+prompts[task].answer+' 다른 표현으로 같은 뜻을 전달해도 됩니다.';break;
      case 'save-attempt': {
        const result=root.querySelector('#result').value;if(!result){message('의미 전달 여부를 선택하세요.');return;}
        const prior=data.attempts.at(-1); const level=result==='yes'?Math.min(prior?.result==='yes'?(prior.level+1):0,3):-1;
        const days=[1,3,7,14][Math.max(0,level)];
        data.attempts.push({at:new Date().toISOString(),concept:'opinion-result',task,kind:prompts[task].kind,elapsedMs:elapsed,latencyMs:firstWord,revealed,understanding:root.querySelector('#understanding').value,result,bottleneck:root.querySelector('#bottleneck').value,level,due:new Date(Date.now()+days*86400000).toISOString()});
        save();task=(task+1)%prompts.length;started=null;firstWord=null;elapsed=null;revealed=false;training();message(`기록했습니다. ${days}일 뒤 복습을 제안합니다.`);break;
      }
      case 'next-turn': transcript[turn]=root.querySelector('#conversation-note').value; if(turn<2){turn++;conversation();}else{turn=0;conversationStart=null;mode=3;render();} break;
      case 'lab-export': {
        const blob=new Blob([JSON.stringify({...data,sessionConversation:transcript},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='eng-learning-records.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);message('기록 파일을 내보냈습니다.');break;
      }
    }
  });
  setInterval(()=>{
    if(mode===0)budget();
    if(mode===1 && started!==null && elapsed===null) {
      const seconds=Math.floor((performance.now()-started)/1000),target=Number(root.querySelector('#lab-limit').value);
      root.querySelector('#attempt-clock').textContent=`${seconds}초 경과${target && seconds>=target && firstWord===null?' · 먼저 짧게 시작해보세요.':''}`;
    }
  },1000);
  questions();render();
})();
