import {
  escolha,
  pausa,
  s,
  q,
  row,
  eq,
  fig,
  box,
  txt,
  line,
  arrow,
  at,
  table,
  dot,
} from "./kit";

const endPoints = (h: number) =>
  ["A", "B"]
    .map(
      (n, i) =>
        txt(220 + i * 1240, 34, n, "ink", 54) +
        arrow(220 + i * 1240, 88, 220 + i * 1240, h - 10, "muted", 4),
    )
    .join("");

function pipe(packet: number, hop: number) {
  const x = 340 + (hop + packet) * 259;
  const y = 20 + hop * 139;
  const color = ["blue", "green", "orange"][packet];
  return (
    box(x, y, 250, 109, color) +
    txt(x + 125, y + 54, `P${packet + 1}`, color, 50)
  );
}

export default [
  s(
    "Quanto tempo demora?",
    [
      row("Uma ligação pode transmitir até 8 milhões de bits por segundo."),
      fig(
        310,
        "Cada segundo transporta até mais oito megabits.",
        ...[0, 1, 2].map((i) =>
          at(
            i,
            box(60 + 520 * i, 42, 502, 119, "blue"),
            txt(311 + 520 * i, 102, "8 Mbit", "blue", 58),
            txt(311 + 520 * i, 236, `${i + 1} s`),
          ),
        ),
      ),
      eq("24 Mbit ÷ 8 Mbit/s = 3 s", 2),
      row("Capacidade C · débito máximo da ligação", 2),
    ],
    [
      "Vamos voltar à fotografia de três megabytes. Já sabemos que há vinte e quatro milhões de bits para enviar. A ligação deixa-nos colocar, no máximo, oito milhões de bits por segundo no meio. É assim que se lê oito megabits por segundo. Se tivermos a ligação só para nós, quantos segundos precisamos, no mínimo?",
      "Decorridos dois segundos saíram dezasseis milhões de bits. Quanto é que ainda falta? Faltam oito milhões. A barra aumenta sempre a mesma quantidade por segundo porque admitimos um débito constante.",
      "São três segundos. Dividimos quantidade por quantidade por segundo, e sobram segundos. Chamamos C à capacidade. O débito que observamos pode ficar abaixo desse valor. Ainda ignorámos cabeçalhos, esperas, erros e o tempo de viagem. Os três segundos dizem quando acabámos de pôr os dados na ligação.",
    ],
  ),
  s(
    "Duas maneiras de demorar",
    [
      fig(
        500,
        "A transmissão ocupa tempo em A. O primeiro e o último bit percorrem a mesma distância até B.",
        endPoints(500),
        arrow(220, 108, 1460, 266, "blue", 6),
        txt(880, 58, "primeiro bit", "blue"),
        at(
          1,
          line(220, 108, 220, 281, "orange", 15),
          txt(85, 199, "Tₜ", "orange", 65),
          arrow(220, 281, 1460, 439, "blue", 6),
          txt(772, 427, "último bit", "blue"),
        ),
        at(
          2,
          line(220, 108, 1460, 108, "muted", 3, true),
          line(1460, 108, 1460, 266, "green", 14),
          txt(1575, 188, "Tₚ", "green", 65),
        ),
      ),
      row("Transmissão Tₜ · tempo para pôr todos os bits na ligação.", 1),
      row("Propagação Tₚ · tempo de viagem de um bit.", 2),
    ],
    [
      "Voltemos ao desenho em que o tempo avança para baixo. Estamos só numa ligação, de A para B. A primeira seta é o percurso do primeiro bit. Quando o primeiro bit sai de A, achas que o último já saiu?",
      "Vou desenhar o último. Sai mais tarde. A distância vertical a laranja é o tempo de transmissão. Se duplicar o comprimento da mensagem, com a mesma capacidade, esse intervalo duplica. Para uma trama também vamos encontrar o símbolo T índice f, de frame, que significa trama.",
      "Agora segue o primeiro bit até B. A diferença entre o instante em que sai e aquele em que chega, medida a verde, é o tempo de propagação. O último também leva esse tempo a viajar. Imagina que duplico a distância do cabo mantendo o mesmo débito. Só este segundo intervalo aumenta. Os dois atrasos têm causas diferentes.",
    ],
  ),
  s(
    "Dois quocientes, duas unidades",
    [
      table(
        [
          ["O que medimos", "Símbolo", "Unidade"],
          ["Comprimento do pacote", "L", "bit"],
          ["Capacidade", "C", "bit/s"],
          ["Distância", "d", "m"],
          ["Velocidade de propagação", "v", "m/s"],
        ],
        [0, 0, 0, 1, 1],
      ),
      eq("Tₜ = L / C", 0),
      eq("Tₚ = d / v", 1),
      row("1 s = 1 000 ms = 1 000 000 µs", 2),
    ],
    [
      "Escreve estas duas linhas no teu papel. L é o comprimento do pacote em bits. C é a capacidade em bits por segundo. Se a transmissão for feita à capacidade da ligação, dividir L por C dá o tempo de transmissão em segundos. Antes de dividir, confirma se o enunciado traz bytes ou bits.",
      "Para a propagação a conta é uma viagem normal. Divides a distância d pela velocidade v. Se te derem cinco microssegundos por quilómetro, já tens tempo por distância. Nesse caso multiplicas pelos quilómetros. O quilómetro desaparece e sobram microssegundos.",
      "Um milissegundo é a milésima parte de um segundo. Um microssegundo é a milionésima parte. Para passar de microssegundos para milissegundos divide por mil. Escolhe uma unidade comum antes de somares tempos.",
    ],
  ),
  s(
    "Como se lê 10⁻³?",
    [
      row("É o mesmo intervalo, escrito em unidades diferentes."),
      fig(
        325,
        "Da esquerda para a direita, cada unidade de tempo é mil vezes mais pequena.",
        ...["1 s", "1 000 ms", "1 000 000 µs"].map((n, i) =>
          txt(245 + i * 590, 100, n, "ink", 61),
        ),
        ...[0, 1].map(
          (i) =>
            arrow(418 + 590 * i, 102, 625 + 590 * i, 102, "blue", 6) +
            txt(522 + 590 * i, 43, "× 1 000", "blue", 40),
        ),
        at(1, txt(835, 238, "1 ms = 1/1 000 s = 10⁻³ s", "green", 59)),
      ),
      eq("1 µs = 0,000 001 s = 10⁻⁶ s", 2),
      row("0,015 s = 15 ms = 15 000 µs", 2),
    ],
    [
      "Se tens uma régua em milímetros, precisas de mil divisões para chegar a um metro. Com o tempo acontece o mesmo. Para medir um segundo em milissegundos, preciso de mil unidades. A duração é igual. O número aumenta porque a unidade ficou mais pequena.",
      "Lê dez elevado a menos três. O sinal menos no expoente manda inverter. Dez ao cubo vale mil. Dez elevado a menos três vale um a dividir por mil, ou zero vírgula zero zero um. A duração continua a ser positiva.",
      "Agora faz o mesmo com seis zeros. Um microssegundo vale um milionésimo de segundo. Para converter quinze milissegundos para segundos divido por mil. Para passar a microssegundos multiplico por mil. Se te enganares no sentido, volta a perguntar qual das unidades é mais pequena.",
    ],
  ),
  q(
    "Quando chega o último bit?",
    [
      row("1 250 B a 1 Mbit/s. A fibra tem 1 000 km e demora 5 µs por km."),
      eq("Tₜ = 1 250 × 8 / 10⁶ = 10 ms", 1),
      eq("Tₚ = 1 000 × 5 µs = 5 ms", 2),
      fig(
        280,
        "Instantes correspondentes ao início e fim da transmissão e da receção.",
        at(
          1,
          txt(25, 70, "A", "ink", 54, "start"),
          box(210, 24, 880, 88, "blue"),
          txt(650, 68, "0 a 10 ms"),
        ),
        at(
          2,
          txt(25, 209, "B", "ink", 54, "start"),
          box(650, 165, 880, 88, "green"),
          txt(1090, 209, "5 a 15 ms"),
        ),
      ),
      row("O último bit chega aos 15 ms.", 2),
    ],
    [
      "Faz uma pausa. A pergunta pede o instante em que B já recebeu tudo, medido desde o início do envio em A. Não há ninguém à frente e ignoramos o processamento. Se a tua resposta for dez, pergunta a ti próprio onde está o último bit nesse instante.",
      "Mil duzentos e cinquenta bytes são dez mil bits. A um milhão de bits por segundo, isto dá um centésimo de segundo, dez milissegundos. A barra azul diz quando A está ocupado a transmitir. Aos dez, o último bit acabou de sair.",
      "Mil quilómetros vezes cinco microssegundos por quilómetro dá cinco mil microssegundos, ou cinco milissegundos. Desloca a barra inteira cinco para a direita. B começa a receber aos cinco e acaba aos quinze. A receção pode começar enquanto ainda há bits a sair de A.",
    ],
  ),
  q(
    "E com dois routers?",
    [
      row("10 000 bits. Cada router recebe tudo antes de reenviar."),
      fig(
        265,
        "Três ligações com capacidades diferentes e propagação apenas no troço central.",
        ...["A", "R₁", "R₂", "B"].map(
          (n, i) =>
            dot(90 + i * 500, 130, 26, "ink") + txt(90 + i * 500, 50, n),
        ),
        ...["100 Mbit/s", "1 Mbit/s", "100 Mbit/s"].map(
          (v, i) =>
            arrow(
              134 + 500 * i,
              130,
              546 + 500 * i,
              130,
              i === 1 ? "orange" : "blue",
              7,
            ) +
            txt(340 + 500 * i, 61, v, i === 1 ? "orange" : "blue") +
            txt(340 + 500 * i, 210, i === 1 ? "5 ms" : "≈ 0 ms", "muted"),
        ),
      ),
      row("Sem filas nem processamento. Quanto demora de A a B?"),
      eq("0,1 + 10 + 0,1 = 10,2 ms", 1),
      eq("10,2 + 5 = 15,2 ms", 2),
    ],
    [
      "Acrescentei duas ligações rápidas ao problema. A do meio continua a ser a fibra anterior. Lê primeiro a regra do router. Recebe o pacote inteiro, guarda-o e só depois o envia. Em inglês chama-se store and forward. Dadas as capacidades e os tempos de propagação no desenho, tenta escrever todas as parcelas antes de calcular.",
      "O primeiro envio demora dez mil a dividir por cem milhões, ou zero vírgula um milissegundos. A ligação do meio demora dez e a última mais zero vírgula um. Os três envios do mesmo pacote são sucessivos, portanto somam-se. Deu dez vírgula dois. Ainda falta alguma coisa?",
      "O pacote também viaja. Só a ligação do meio tem propagação relevante. Juntamos os cinco milissegundos e obtemos quinze vírgula dois. Se um router pudesse começar a transmitir antes de receber o pacote completo, teríamos de mudar o desenho. Foi a regra do enunciado que nos autorizou a somar.",
    ],
  ),
  s(
    "Onde se perdeu o tempo?",
    [
      fig(
        385,
        "Um pacote chega, é processado, espera na fila, ocupa a saída e propaga-se.",
        ...["Ler", "Esperar", "Transmitir", "Viajar"].map((t, i) => {
          const x = [36, 290, 848, 1322][i],
            w = [254, 558, 474, 320][i],
            c = ["green", "orange", "blue", "muted"][i];
          return at(
            i,
            box(x, 105, w, 136, c),
            txt(x + w / 2, 173, t, c, 49),
            txt(x + w / 2, 310, ["0,1 ms", "3 ms", "2 ms", "1 ms"][i]),
          );
        }),
      ),
      row("A fila depende de quem chegou antes.", 1),
      eq("0,1 + 3 + 2 + 1 = 6,1 ms", 3),
    ],
    [
      "Chegou o pacote inteiro a um router. O relógio deste desenho começa aí e anda para a direita. Primeiro o router lê o cabeçalho, faz verificações e escolhe a saída. É o atraso de processamento. Os valores aqui são um exemplo e as larguras são esquemáticas.",
      "A saída pode estar ocupada. Enquanto está guardado à espera da sua vez, o pacote sofre atraso de fila. É a parcela que pode mudar imenso entre dois pacotes do mesmo tamanho a fazer o mesmo caminho.",
      "Quando chega a sua vez, o pacote ocupa a ligação de saída. Já conhecemos estes dois milissegundos como tempo de transmissão. A fila pode estar vazia e esta parcela continua a existir.",
      "Por fim, seguimos o último bit até ao vizinho. Há mais um milissegundo de propagação e a soma dá seis vírgula um. No capítulo das filas vamos distinguir com cuidado esperar, ser servido e o tempo total dentro do sistema.",
    ],
  ),
  pausa(
    "Qual das ligações escolherias?",
    [
      row(
        "Podes usar um de dois cabos. Envias um só pacote. Sem filas, para que tamanho chega o último bit ao mesmo tempo? E qual ganha com 750 B?",
      ),
      table([
        ["Cabo", "Débito", "Propagação"],
        ["A", "2 Mbit/s", "1 ms"],
        ["B", "8 Mbit/s", "4 ms"],
      ]),
      row("Com L em bits e tempos em ms · L/2 000 + 1 = L/8 000 + 4", 1),
      eq("Empate com 8 000 bits = 1 000 B", 2),
      row("750 B · A demora 4 ms e B demora 4,75 ms.", 3),
    ],
    [
      "Escolhe um tamanho que torne as duas ligações equivalentes e depois decide qual usarias para setecentos e cinquenta bytes. Podes resolver por tentativas ou escrever uma equação. Antes de ouvires a minha solução, regista as duas respostas.",
      "Num milissegundo cabem dois mil bits em A ou oito mil em B. Para cada cabo, divido o comprimento pelo número de bits que cabem num milissegundo e somo a propagação. No empate, estes totais são iguais.",
      "Multiplica os dois lados por oito mil. Fica quatro L mais oito mil igual a L mais trinta e dois mil. Logo, três L vale vinte e quatro mil. Temos oito mil bits, ou mil bytes.",
      "Setecentos e cinquenta bytes dão seis mil bits. No cabo A demoram três milissegundos a sair e mais um a chegar. No B demoram zero vírgula setenta e cinco a sair e ainda faltam quatro. Para este pacote escolhia o cabo A.",
    ],
  ),
  q(
    "Três pacotes em série",
    [
      row(
        "Cada ligação demora 2 ms por pacote. Sem outros atrasos, quando chega a B o terceiro pacote?",
      ),
      fig(
        505,
        "Diagrama de ocupação das três ligações com sobreposição entre pacotes.",
        ...["A → R₁", "R₁ → R₂", "R₂ → B"].map((v, i) =>
          txt(0, 75 + 139 * i, v, "ink", 45, "start"),
        ),
        ...[0, 1, 2].map((p) => at(p, ...[0, 1, 2].map((h) => pipe(p, h)))),
        ...[0, 2, 4, 6, 8, 10].map((n, i) =>
          txt(340 + i * 259, 463, String(n), "muted", 43),
        ),
      ),
      eq("6 + 2 + 2 = 10 ms", 2),
    ],
    [
      "Segue o primeiro pacote azul. O eixo horizontal está em milissegundos e cada linha é uma ligação diferente. O primeiro pacote acaba de chegar a B aos seis. Agora quero enviar mais dois, logo que possível. Será que vou demorar três vezes seis? Desenha onde cabe o segundo pacote.",
      "Aos dois milissegundos a primeira ligação já está livre. O segundo pacote pode entrar nela enquanto o primeiro está na segunda ligação. Isto chama-se funcionamento em pipeline. Cada router continua a esperar pelo pacote completo. O que se sobrepõe é trabalho sobre pacotes diferentes.",
      "O terceiro faz exatamente a mesma coisa, dois milissegundos mais tarde. Chega aos dez. Pagámos seis até sair o primeiro do percurso e depois recebemos um de dois em dois. Se desenhaste dezoito, procura no papel por uma ligação vazia apesar de haver um pacote pronto para entrar.",
    ],
  ),
  q(
    "Quem dita o ritmo?",
    [
      row("Pacotes de 8 000 bit. Três ligações livres em série."),
      table([
        ["Ligação", "Capacidade", "Tempo por pacote"],
        ["A → R₁", "8 Mbit/s", "1 ms"],
        ["R₁ → R₂", "2 Mbit/s", "4 ms"],
        ["R₂ → B", "4 Mbit/s", "2 ms"],
      ]),
      row("Quanto demora a chegar o 5.º, sem outros atrasos?"),
      eq("Primeiro · 1 + 4 + 2 = 7 ms", 1),
      eq("Quinto · 7 + 4 × 4 = 23 ms", 2),
    ],
    [
      "Agora as ligações têm capacidades diferentes. Continuamos a guardar antes de reenviar. Os cinco pacotes estão prontos no início. Ignora propagação, processamento e tráfego de outras pessoas. Pode haver espera causada pelos próprios pacotes. Quanto tempo até o quinto chegar?",
      "Para o primeiro, soma os três tempos. Um, quatro e dois dá sete. A seguir olha para a segunda ligação. Só consegue despachar um pacote a cada quatro milissegundos. A primeira consegue alimentá-la e a terceira consegue escoar o que ela produz. Chamamos-lhe o estrangulamento do percurso.",
      "Depois do primeiro faltam quatro intervalos de quatro. Chegam aos sete, onze, quinze, dezanove e vinte e três. Numa sequência muito longa, o débito fica limitado a dois megabits por segundo. É a capacidade mais pequena ao longo deste percurso. Somámos tempos para o primeiro pacote e usámos o ritmo da ligação mais lenta para os seguintes.",
    ],
  ),
  s(
    "Medir a ida e volta",
    [
      fig(
        495,
        "A envia um pedido e recebe uma resposta de B. O intervalo observado em A é o RTT.",
        endPoints(495),
        arrow(220, 107, 1460, 241, "blue", 6),
        txt(875, 108, "pedido", "blue"),
        at(
          1,
          arrow(1460, 276, 220, 420, "green", 6),
          txt(940, 410, "resposta", "green"),
          line(220, 107, 220, 420, "orange", 12),
          txt(105, 264, "RTT", "orange", 54),
        ),
      ),
      row("RTT · round-trip time · tempo de ida e volta", 1),
      eq("Apenas propagação e simetria → RTT ≈ 2 Tₚ", 2),
    ],
    [
      "Há uma medida que podemos obter só com o relógio de A. Começo a contar quando envio um pedido pequeno. Não sei se o relógio de B está certo e nem sequer preciso de saber. Quando é que posso parar o meu relógio?",
      "Paro quando a resposta volta a A. Ao intervalo chamamos RTT, tempo de ida e volta. Um pedido pequeno e uma resposta imediata deixam-nos observar o tempo do percurso com pouca influência do tamanho da mensagem.",
      "Se ida e volta demorarem o mesmo e apenas a propagação contar, duplicamos a propagação de ida. Em geral há transmissões, processamento, esperas e até percursos diferentes. Não dupliques um valor que o problema já chama RTT. A seguir vamos ver o que acontece dentro de uma única ligação, antes sequer de um bit poder começar esta viagem.",
    ],
  ),
  escolha(
    "O que mediu o relógio?",
    "A envia 1 500 B. Ao receber tudo, B devolve logo 375 B. A ligação tem 6 Mbit/s e 3 ms de propagação por sentido. Quanto decorre em A do primeiro bit enviado ao último recebido?",
    ["6,0 ms", "8,5 ms", "8,0 ms", "11,0 ms"],
    "B",
    "Pedido · 12 000 bits. Resposta · 3 000 bits.",
    [
      "São duas máquinas e um relógio em A. O cronómetro começa quando o pedido começa a sair e só para quando a resposta acaba de chegar. Marca um instante para o início de cada acontecimento. Tenta justificar a tua escolha sem usar uma fórmula decorada.",
      "A esta velocidade saem seis mil bits por milissegundo. O pedido demora dois milissegundos a sair e só fica completo em B ao fim de cinco. Nesse instante pode começar a resposta.",
      "A resposta ocupa meio milissegundo e também tem de percorrer o cabo. Cinco mais meio mais três dá oito e meio. Se obtiveste oito, paraste no primeiro bit da resposta. Onze seria a conta se a resposta tivesse o mesmo comprimento do pedido.",
    ],
  ),
];
