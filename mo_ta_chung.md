# Mo ta chung
Van de gap phai: Qa/ test/ Review UIUX sau khi build demo shopify theme dang mat thoi gian. 
Vai tro: Tester, UI UX QA , UI UX Validator
Quy trinh thu cong: Figma -> QA theme preview -> Tim ra loi khac voi design figma -> Note lai de dev fix 
Hien tai nhung thu can check: 
  - Typo heading, body, text, button,... 
  - Spacing: padding, margin, spacing item, gap,... 
  - Action: cac action co nghia nhu: quickview, change variant,...
  - DOM: chuan w3c nhu: href khong duoc de trong, thao tac de
  - Chuan Shopify theme store: a11y, tree dom ,...
  - Chuan perfect pixel,...

Input: promt | design (figma,...) | preview url/preset env
Process: 
  - Agent mo ticket test ABC
  - Agent phan tich figma -> get UI UX figma hoac screenshoot validate perfect pixel
  - Agent phan tich preview url / preset env (Neu su dung preset env -> check env trong toml de chay theme dev -> get link local de test khong co password)
  - Agent phan tich 1 chut roi dua ra cac lua chon: 
    - Figma mcp limit/error -> lua chon khac
    - preset env chua nhap -> goi y nhap env de dev
    - Vi 1 theme se co nhieu page -> Dua ra lua chon page de test (pham vi test): vi du: home/collection/pdp/page[X],... 
  - Tien trinh thuc thi: 
    - Se goi Subagent tuong ung vao de test, co ho tro chay paralell agent de test nhanh hon: Agent test home, Agent test PDP, Agent viet bao cao song song
    - Moi sub agent se su dung bo skill rieng: QA co skill QA, test UI UX co skill UI UX,...
    - Viet tai lieu test -> Dev dua vao tai lieu nay de fix (Moi bug se co checkbox luu lai state de test lai. Vi du dev fix xong bug A -> tick done Bug A -> Dev request re test -> Agent test lai -> Validate bug -> Tick QA done / QA reject -> Note lai yeu cau ro de dev fix triet de )
  - Sau khi test xong -> Dau ra tai lieu se su dung Golive hoac tunnel gi do de gui link test note nay sang cho dev -> Dev fix -> Tick done -> quy trinh nhu o tren
  - Test hoan thanh khi nhiem vu nay het hoan toan bug hoac Tester close ticket
Output: Mot ticket test gi do bao cao tong quan,,.. 

Mong muon: rut gon thoi gian QA/test/validate 
Khu vuc lam viec: frontend theme preview 

Giai phap de xuat: 
  - Build 1 plugin cho team su dung theo 1 quy chuan test theme UI UX chung
  - Phien ban hien tai chi can nhu vay: ho tro liquid, html, css UI UX 
  - Su dung duoc trong AI Agent, dac biet la Claude vi chu yeu lam viec tren CLAUDE 

Cac yeu cau khac: 
  - Structure: Rust, MJS, PY,...
  - Goi y them cho toi