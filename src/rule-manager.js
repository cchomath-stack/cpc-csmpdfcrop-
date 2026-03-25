export class RuleManager {
  constructor(tbodyId, addBtnId, validateContainerId, totalPagesDisplayId) {
    this.tbody = document.getElementById(tbodyId);
    this.addBtn = document.getElementById(addBtnId);
    this.validateContainer = document.getElementById(validateContainerId);
    this.totalPagesDisplay = document.getElementById(totalPagesDisplayId);
    
    this.rules = [];
    this.totalPages = 0;
    this.ruleCounter = 0;
    
    this.addBtn.addEventListener('click', () => this.addRule());
  }

  setTotalPages(total) {
    this.totalPages = total;
    this.totalPagesDisplay.textContent = total;
    this.validateRules();
  }

  addRule(start = 1, end = this.totalPages || 1, name) {
    if (!name) name = `split_${++this.ruleCounter}`;
    
    // type="number" 사용 시 OS가 영어 자판으로 강제 전환하여 다음 탭에서 한글을 칠 때 매번 한영키를 눌러야 하는 불편함 방지
    // type="text" 에 inputmode="numeric"을 조합해 한글 상태(IME)를 그대로 유지하게 함
    const trHtml = `
      <tr>
        <td><input type="text" inputmode="numeric" pattern="[0-9]*" class="rule-start" value="${start}" style="width:60px;"></td>
        <td>-</td>
        <td><input type="text" inputmode="numeric" pattern="[0-9]*" class="rule-end" value="${end}" style="width:60px;"></td>
        <td><input type="text" class="rule-name" value="${name}"></td>
        <td><button class="delete-btn">X</button></td>
      </tr>
    `;
    this.tbody.insertAdjacentHTML('beforeend', trHtml);
    
    const tr = this.tbody.lastElementChild;
    
    tr.querySelector('.delete-btn').addEventListener('click', () => {
      tr.remove();
      this.validateRules();
    });
    
    const inputs = tr.querySelectorAll('input');
    inputs.forEach(input => {
      input.addEventListener('input', () => this.validateRules());
    });
    
    this.validateRules();
  }

  getRules() {
    const rules = [];
    const rows = this.tbody.querySelectorAll('tr');
    
    rows.forEach(row => {
      const start = parseInt(row.querySelector('.rule-start').value, 10);
      const end = parseInt(row.querySelector('.rule-end').value, 10);
      const name = row.querySelector('.rule-name').value.trim();
      
      rules.push({ start, end, name });
    });
    
    return rules;
  }

  validateRules() {
    this.validateContainer.innerHTML = '';
    const rules = this.getRules();
    let isValid = true;
    
    if (rules.length === 0) return false;
    
    // Check basic validity
    rules.forEach((rule, idx) => {
      if (isNaN(rule.start) || isNaN(rule.end) || !rule.name) {
        this.addError(`규칙 ${idx + 1}: 값이 유효하지 않습니다.`);
        isValid = false;
      }
      else if (rule.start > rule.end) {
        this.addError(`규칙 ${idx + 1}: 시작 페이지가 종료 페이지보다 큽니다.`);
        isValid = false;
      }
      else if (rule.start < 1) {
        this.addError(`규칙 ${idx + 1}: 페이지 범위는 1 이상이어야 합니다.`);
        isValid = false;
      }
    });
    
    // Check overlaps
    for(let i=0; i<rules.length; i++) {
        for(let j=i+1; j<rules.length; j++) {
            const r1 = rules[i];
            const r2 = rules[j];
            if(r1.start <= r2.end && r2.start <= r1.end) {
                 this.addError(`규칙 ${i + 1}과 ${j + 1}: 페이지 범위가 겹칩니다.`);
                 isValid = false;
            }
        }
    }
    
    return isValid;
  }

  addError(msg) {
    const div = document.createElement('div');
    div.className = 'error-msg';
    div.textContent = msg;
    this.validateContainer.appendChild(div);
  }
}
