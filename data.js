// Treino, exercícios e referências. Para mudar o programa, edite este arquivo.
const MW = 'https://musclewiki.com/pt-br/exercises';

// Grupos seguem a divisão do MuscleWiki.
export const MUSCLES = {
  peito:       { nome: 'Peito', url: `${MW}/chest` },
  costas:      { nome: 'Dorsais e costas', url: `${MW}/lats` },
  quadriceps:  { nome: 'Quadríceps', url: `${MW}/quads` },
  posteriores: { nome: 'Posteriores da coxa', url: `${MW}/hamstrings` },
  gluteos:     { nome: 'Glúteos', url: `${MW}/glutes` },
  delt_ant:    { nome: 'Deltoide anterior', url: `${MW}/anterior-deltoid` },
  delt_lat:    { nome: 'Deltoide lateral', url: `${MW}/shoulders` },
  delt_post:   { nome: 'Deltoide posterior', url: `${MW}/shoulders` },
  biceps:      { nome: 'Bíceps', url: `${MW}/biceps` },
  triceps:     { nome: 'Tríceps', url: `${MW}/triceps` },
  panturrilha: { nome: 'Panturrilhas', url: `${MW}/calves` },
  abdomen:     { nome: 'Abdômen', url: `${MW}/abdominals` },
};

// Como anotar a carga em cada tipo de equipamento; inc = aumento sugerido (editável no app).
export const LOADS = {
  barra:  { label: 'some a barra e os discos', inc: 2 },
  smith:  { label: 'some os discos dos dois lados', inc: 2 },
  halter: { label: 'peso de cada halter', inc: 2, max: 20 },
  um_halter: { label: 'peso do halter', inc: 2, max: 20 },
  polia:  { label: 'número marcado na máquina', inc: 2.5 },
  maquina:{ label: 'número marcado na máquina', inc: 5 },
  corpo:  { label: 'só o peso extra, 0 se não usar', inc: 2 },
};

const PRESS = { peito: 1, triceps: .5, delt_ant: .5 };
const OMBRO = { delt_ant: 1, delt_lat: .5, triceps: .5 };
const PULL = { costas: 1, biceps: .5 };
const ROW = { costas: 1, biceps: .5, delt_post: .5 };
const SQUAT = { quadriceps: 1, gluteos: .5 };
const HINGE = { gluteos: 1, posteriores: .5 };

// lombar: true = exige sustentação da lombar, então a série para a 3 repetições da falha.
export const EX = {
  supino_reto: { nome: 'Supino reto com barra', carga: 'barra', m: PRESS, dica: 'Glúteos no banco e pés no chão, sem exagerar o arco da lombar. Use os apoios de segurança.', alt: ['supino_smith', 'supino_halteres'] },
  supino_smith: { nome: 'Supino reto no Smith', carga: 'smith', m: PRESS, dica: 'Ajuste as travas de segurança logo abaixo do peito.', alt: ['supino_reto', 'supino_halteres'] },
  supino_halteres: { nome: 'Supino reto com halteres', carga: 'halter', m: PRESS, dica: 'Suba os halteres apoiados nas coxas, em vez de puxá-los do chão.', alt: ['supino_reto', 'supino_smith'] },
  puxada: { nome: 'Puxada alta', carga: 'polia', m: PULL, dica: 'Tronco firme. Não jogue o corpo para trás para vencer a carga.', alt: ['barra_fixa', 'puxada_supinada'] },
  puxada_supinada: { nome: 'Puxada com pegada supinada', carga: 'polia', m: PULL, dica: 'Palmas voltadas para você, cotovelos descendo junto ao tronco.', alt: ['puxada', 'barra_fixa'] },
  barra_fixa: { nome: 'Barra fixa', carga: 'corpo', m: PULL, dica: 'Se não completar 6 repetições, troque pela puxada. Desça sem saltar da barra.', alt: ['puxada', 'puxada_supinada'] },
  remada_apoiada: { nome: 'Remada com halteres, peito apoiado', carga: 'halter', m: ROW, dica: 'Peito no banco inclinado o tempo todo: é ele que poupa a lombar.', alt: ['remada_unilateral', 'remada_baixa'] },
  remada_unilateral: { nome: 'Remada unilateral apoiada no banco', carga: 'um_halter', m: ROW, porLado: true, dica: 'Mão e joelho no banco, coluna neutra, sem girar o tronco.', alt: ['remada_apoiada', 'remada_baixa'] },
  remada_baixa: { nome: 'Remada baixa na polia', carga: 'polia', m: ROW, lombar: true, dica: 'Tronco parado na vertical. Só os braços se movem; não curve para alcançar o cabo.', alt: ['remada_apoiada', 'remada_unilateral'] },
  supino_incl_halteres: { nome: 'Supino inclinado com halteres', carga: 'halter', m: PRESS, dica: 'Banco a cerca de 30 graus, costas inteiras apoiadas.', alt: ['supino_incl_smith', 'supino_halteres'] },
  supino_incl_smith: { nome: 'Supino inclinado no Smith', carga: 'smith', m: PRESS, dica: 'Banco a cerca de 30 graus, barra descendo na parte alta do peito.', alt: ['supino_incl_halteres', 'supino_smith'] },
  crossover: { nome: 'Crossover', carga: 'polia', m: { peito: 1 }, dica: 'Um pé à frente e abdômen firme, sem arquear.', alt: ['crucifixo'] },
  crucifixo: { nome: 'Crucifixo com halteres', carga: 'halter', m: { peito: 1 }, dica: 'Cotovelos levemente dobrados, até sentir o peito alongar.', alt: ['crossover'] },
  desenvolvimento: { nome: 'Desenvolvimento sentado com halteres', carga: 'halter', m: OMBRO, dica: 'Encosto quase na vertical e costas inteiras apoiadas. Se a lombar arquear para subir, reduza a carga.', alt: ['desenvolvimento_smith'] },
  desenvolvimento_smith: { nome: 'Desenvolvimento sentado no Smith', carga: 'smith', m: OMBRO, dica: 'Encosto quase na vertical, barra descendo à frente do rosto até o queixo. Costas sempre apoiadas.', alt: ['desenvolvimento'] },
  elev_lateral: { nome: 'Elevação lateral com halteres', carga: 'halter', m: { delt_lat: 1 }, dica: 'Suba até a linha dos ombros, sem impulso do tronco.', alt: ['elev_lateral_polia'] },
  elev_lateral_polia: { nome: 'Elevação lateral na polia', carga: 'polia', m: { delt_lat: 1 }, porLado: true, dica: 'Polia baixa, cabo passando à frente ou atrás do corpo.', alt: ['elev_lateral'] },
  crucifixo_inverso: { nome: 'Crucifixo inverso, peito apoiado', carga: 'halter', m: { delt_post: 1 }, dica: 'Deitado de frente no banco inclinado. Não faça com o tronco curvado livre.', alt: ['face_pull'] },
  face_pull: { nome: 'Face pull na polia', carga: 'polia', m: { delt_post: 1 }, dica: 'Corda na altura do rosto, cotovelos altos, tronco parado.', alt: ['crucifixo_inverso'] },
  triceps_polia: { nome: 'Tríceps na polia', carga: 'polia', m: { triceps: 1 }, dica: 'Cotovelos fixos ao lado do corpo.', alt: ['triceps_unilateral'] },
  triceps_unilateral: { nome: 'Tríceps unilateral na polia', carga: 'polia', m: { triceps: 1 }, porLado: true, dica: 'Um braço por vez, ombro parado.', alt: ['triceps_polia'] },
  rosca_halteres: { nome: 'Rosca com halteres', carga: 'halter', m: { biceps: 1 }, dica: 'Sem balançar. Sente-se se a lombar compensar.', alt: ['rosca_polia', 'rosca_inclinada'] },
  rosca_polia: { nome: 'Rosca na polia', carga: 'polia', m: { biceps: 1 }, dica: 'Cotovelos parados, sem inclinar o tronco para trás.', alt: ['rosca_halteres', 'rosca_inclinada'] },
  rosca_inclinada: { nome: 'Rosca no banco inclinado', carga: 'halter', m: { biceps: 1 }, dica: 'Costas apoiadas e braços pendentes atrás do tronco.', alt: ['rosca_halteres', 'rosca_polia'] },
  leg_press: { nome: 'Leg press', carga: 'maquina', m: SQUAT, dica: 'Desça só até onde o quadril continua colado no encosto. Se ele enrola, a lombar curva sob carga.', alt: ['agach_smith', 'agach_goblet'] },
  agach_smith: { nome: 'Agachamento no Smith', carga: 'smith', m: SQUAT, lombar: true, dica: 'Desça até onde a coluna fica neutra. Incomodou a lombar, troque pelo leg press.', alt: ['leg_press', 'agach_goblet'] },
  agach_goblet: { nome: 'Agachamento com halter à frente', carga: 'um_halter', m: SQUAT, lombar: true, dica: 'Halter junto ao peito, tronco alto. Pegue o halter do suporte, não do chão.', alt: ['leg_press', 'agach_smith'] },
  bulgaro: { nome: 'Agachamento búlgaro', carga: 'halter', m: SQUAT, lombar: true, porLado: true, dica: 'Tronco alto e quadril de frente. Comece só com o peso do corpo.', alt: ['leg_press', 'subida_banco'] },
  subida_banco: { nome: 'Subida no banco com halteres', carga: 'halter', m: SQUAT, porLado: true, dica: 'Banco baixo e firme; suba com a perna de cima, sem impulso.', alt: ['bulgaro', 'leg_press'] },
  elev_pelvica: { nome: 'Elevação pélvica com carga', carga: 'smith', m: HINGE, lombar: true, dica: 'Termine com o tronco reto, costelas baixas. Não arqueie as costas no topo.', alt: ['ponte_unilateral'] },
  ponte_unilateral: { nome: 'Ponte de glúteos unilateral', carga: 'corpo', m: HINGE, porLado: true, dica: 'No chão, uma perna por vez. Pare quando o tronco ficar reto.', alt: ['elev_pelvica'] },
  flexora: { nome: 'Flexora', carga: 'maquina', m: { posteriores: 1 }, dica: 'Quadril colado no apoio, sem arquear para puxar mais carga.', alt: ['flexora_unilateral'] },
  flexora_unilateral: { nome: 'Flexora unilateral', carga: 'maquina', m: { posteriores: 1 }, porLado: true, dica: 'Uma perna por vez, com cerca de metade da carga.', alt: ['flexora'] },
  extensora: { nome: 'Extensora', carga: 'maquina', m: { quadriceps: 1 }, dica: 'Costas no encosto, desça devagar.', alt: ['extensora_unilateral'] },
  extensora_unilateral: { nome: 'Extensora unilateral', carga: 'maquina', m: { quadriceps: 1 }, porLado: true, dica: 'Uma perna por vez, com cerca de metade da carga.', alt: ['extensora'] },
  pant_leg: { nome: 'Panturrilha no leg press', carga: 'maquina', m: { panturrilha: 1 }, dica: 'Joelhos quase estendidos, alongue bem embaixo. Mantenha a trava de segurança.', alt: ['pant_pe', 'pant_smith'] },
  pant_pe: { nome: 'Panturrilha em pé com halteres', carga: 'halter', m: { panturrilha: 1 }, dica: 'Ponta dos pés em um degrau, pausa curta embaixo.', alt: ['pant_leg', 'pant_smith'] },
  pant_smith: { nome: 'Panturrilha no Smith', carga: 'smith', m: { panturrilha: 1 }, dica: 'Ponta dos pés em um degrau, tronco reto.', alt: ['pant_leg', 'pant_pe'] },
  prancha: { nome: 'Prancha', carga: 'corpo', m: { abdomen: 1 }, tempo: true, dica: 'Glúteos contraídos. Pare quando o quadril começar a cair.', alt: ['prancha_lateral', 'pallof'] },
  prancha_lateral: { nome: 'Prancha lateral', carga: 'corpo', m: { abdomen: 1 }, tempo: true, porLado: true, dica: 'Joelhos no chão se precisar. Corpo em linha.', alt: ['prancha', 'pallof'] },
  pallof: { nome: 'Pallof parado na polia', carga: 'polia', m: { abdomen: 1 }, tempo: true, porLado: true, dica: 'Braços estendidos à frente, resistindo à rotação.', alt: ['prancha', 'prancha_lateral'] },
};

// alterna: linha que combina bem para fazer uma série de cada
const s = (id, ex, series, min, max, descanso, alterna) => ({ id, ex, series, min, max, descanso, alterna });
// dow: 1 = segunda ... 5 = sexta
export const DAYS = [
  { id: 'SA', nome: 'Superior A', foco: 'Superiores completo', curto: 'Seg', dia: 'Segunda', dow: 1, slots: [
    s('SA1', 'supino_reto', 3, 6, 10, 150), s('SA2', 'puxada', 3, 6, 10, 150), s('SA3', 'remada_apoiada', 3, 8, 12, 120),
    s('SA4', 'supino_incl_halteres', 2, 8, 12, 120), s('SA5', 'elev_lateral', 3, 10, 15, 75),
    s('SA6', 'triceps_polia', 2, 10, 15, 60, 'SA7'), s('SA7', 'rosca_halteres', 2, 10, 15, 60) ] },
  { id: 'IA', nome: 'Inferior', curto: 'Ter', dia: 'Terça', dow: 2, slots: [
    s('IA1', 'leg_press', 4, 6, 10, 150), s('IA3', 'flexora', 4, 8, 12, 120), s('IA7', 'elev_pelvica', 3, 8, 12, 120),
    s('IA4', 'extensora', 3, 10, 15, 90), s('IA5', 'pant_leg', 3, 10, 15, 75) ] },
  // Antes de costas e bíceps (quinta) e de peito (sexta): por isso é curto e centrado nos ombros.
  { id: 'SD', nome: 'Superior D', foco: 'Ombros e braços', curto: 'Qua', dia: 'Quarta', dow: 3, slots: [
    s('SD1', 'desenvolvimento', 3, 8, 12, 120), s('SD2', 'elev_lateral', 3, 10, 15, 75), s('SD3', 'face_pull', 3, 10, 15, 75),
    s('SD4', 'triceps_unilateral', 2, 10, 15, 60, 'SD5'), s('SD5', 'rosca_inclinada', 2, 10, 15, 60) ] },
  { id: 'SB', nome: 'Superior B', foco: 'Costas e bíceps', curto: 'Qui', dia: 'Quinta', dow: 4, slots: [
    s('SB1', 'barra_fixa', 3, 6, 10, 150), s('SB3', 'remada_baixa', 3, 8, 12, 120), s('SB9', 'remada_unilateral', 2, 8, 12, 90),
    s('SB5', 'crucifixo_inverso', 3, 10, 15, 75), s('SB7', 'rosca_polia', 3, 10, 15, 75), s('SB10', 'prancha_lateral', 2, 20, 40, 60) ] },
  { id: 'SC', nome: 'Superior C', foco: 'Peito, ombros e tríceps', curto: 'Sex', dia: 'Sexta', dow: 5, slots: [
    s('SC1', 'supino_incl_smith', 3, 6, 10, 150), s('SC2', 'supino_halteres', 2, 8, 12, 120), s('SC3', 'crossover', 3, 10, 15, 75),
    s('SC4', 'elev_lateral_polia', 3, 10, 15, 75), s('SC5', 'triceps_polia', 3, 10, 15, 75), s('SC6', 'prancha', 2, 20, 40, 60) ] },
];
// Treinos que saíram do programa, para o histórico antigo continuar legível.
export const OLD_DAYS = { IB: 'Inferior B' };

export const STUDIES = [
  { regra: 'Cerca de 10 séries semanais por músculo grande', base: 'A diretriz do ACSM reuniu 137 revisões sistemáticas e associou 10 ou mais séries semanais a mais hipertrofia.', limite: 'Mais volume tende a render mais, com ganho cada vez menor. Neste programa, as pernas ficam abaixo de 10, porque têm um só treino por semana.', ref: 'Currier et al., 2026 (ACSM)', doi: '10.1249/MSS.0000000000003897' },
  { regra: 'Série indireta conta 0,5', base: 'Em 67 estudos, contar pela metade as séries que atingem o músculo de forma indireta foi o método que melhor explicou os resultados.', limite: 'Quais exercícios contam como indiretos para cada músculo foi decisão deste app.', ref: 'Pelland et al., 2026', doi: '10.1007/s40279-025-02344-w' },
  { regra: 'Superiores em quatro dias, inferiores em um', base: 'Frequência maior favorece a força. Para hipertrofia, o efeito foi pequeno ou nulo com volume igual.', limite: 'Um treino de pernas por semana limita sobretudo o volume e o ganho de força delas.', ref: 'Pelland et al., 2026', doi: '10.1007/s40279-025-02344-w' },
  { regra: 'Parar perto da falha, não nela', base: 'O músculo cresce mais quando a série termina mais perto da falha. A força muda pouco com isso.', limite: 'A análise é exploratória, e o ponto ideal exato continua incerto.', ref: 'Robinson et al., 2024', doi: '10.1007/s40279-024-02069-2' },
  { regra: 'A falha total não é necessária', base: 'Quinze estudos não mostraram vantagem de ir até a falha muscular momentânea para hipertrofia.', limite: '', ref: 'Refalo et al., 2023', doi: '10.1007/s40279-022-01784-y' },
  { regra: 'Aquecer com 40% e 80% da carga', base: 'Em 40 homens treinados, uma série de 6 repetições com 40% e outra com 80% da carga do dia rendeu mais no supino do que só a série leve.', limite: 'É um estudo pequeno, com supino e agachamento. Usar a regra nos outros exercícios foi decisão deste app.', ref: 'Ribeiro et al., 2020', doi: '10.3390/ijerph17186882' },
  { regra: 'Reduzir a carga quando ela trava', base: 'Em uma pesquisa com 246 atletas de força e fisiculturismo, todos faziam períodos mais leves, muitas vezes quando o rendimento parava.', limite: 'É costume, não prova. Uma semana sem treinar não melhorou os resultados em outro estudo (Coleman et al., 2024). Os 3 treinos e os 10% são escolhas deste app.', ref: 'Rogerson et al., 2024', doi: '10.1186/s40798-024-00691-y' },
  { regra: 'Treinar com carga mesmo com dor lombar crônica', base: 'Em 10 ensaios com 434 pessoas, a musculação reduziu a dor lombar crônica inespecífica, com certeza moderada.', limite: 'Não vale para dor aguda, irradiada ou sem avaliação.', ref: 'Rodríguez-Domínguez et al., 2026', doi: '10.1080/09638288.2025.2566275' },
  { regra: 'Carga externa é segura, mas não milagrosa', base: 'Em 13 ensaios com dor lombar crônica, treinar com carga foi seguro e teve efeito parecido com o do exercício sem carga.', limite: 'Regularidade parece pesar mais que a carga.', ref: 'Ranzani et al., 2025', doi: '10.33393/aop.2025.3533' },
];
