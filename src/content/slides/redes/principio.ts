import {
  opcoes,
  escolha,
  s,
  q,
  row,
  eq,
  fig,
  txt,
  dot,
  line,
  box,
  at,
  arrow,
  path,
  table,
} from "./kit";

// Crop the same miniature into three strips. No fragment relies on a
// separate SVG id, so the speaker and the script can clone the artwork.
const picture = [
  dot(203, 59, 32, "orange"),
  path(
    "M0 112 L48 69 L121 133 M94 110 L127 82 L161 108 L180 95 L241 145",
    "green",
    6,
  ),
  path(
    "M0 145 Q41 132 82 145 T164 145 T246 145 T328 145 M0 167 Q41 154 82 167 T164 167 T246 167 T328 167 M0 189 Q41 176 82 189 T164 189 T246 189 T328 189",
    "blue",
    5,
  ),
  path(
    "M235 144 L254 69 L278 69 L299 143 M247 67 V49 L266 34 L285 49 V67 Z M253 50 H279 M264 48 V70",
    "ink",
    5,
  ),
].join("");
export function photo(x: number, y: number, part?: number) {
  const w = part ? 108 : 324;
  return (
    `<svg x="${x}" y="${y}" width="${w}" height="210" viewBox="${((part ?? 1) - 1) * 108} 0 ${w} 210">` +
    '<rect width="324" height="210" fill="var(--rc-paper)"/>' +
    picture +
    "</svg>" +
    path(`M${x} ${y}h${w}v210h-${w}Z`, "ink", 4)
  );
}
const trail = (y: number, color: string) =>
  path(
    `M368 227 C480 227 493 ${y} 638 ${y} H1080 C1215 ${y} 1221 227 1310 227`,
    color,
    5,
  );
export default [
  s(
    "Redes de Computadores",
    [
      row("Envias uma fotografia. O que é que chega primeiro?"),
      fig(
        500,
        "Uma fotografia viaja em três partes que chegam fora de ordem.",
        trail(114, "blue"),
        trail(350, "green"),
        trail(227, "orange"),
        photo(32, 122),
        txt(194, 403, "Tu"),
        box(1324, 122, 324, 210, "muted"),
        txt(1486, 226, "?", "muted", 92),
        txt(1486, 403, "A Inês"),
        ...(
          [
            ["blue", 615, 114],
            ["orange", 1030, 227],
            ["green", 820, 350],
          ] as const
        ).map(
          ([c, x, y], i) =>
            `<g transform="translate(${x} ${y}) scale(.76)">${photo(-54, -105, i + 1)}</g>` +
            at(
              1,
              dot(x - 90, y, 31, c),
              txt(x - 90, y - 1, String(i + 1), "paper", 40),
            ),
        ),
      ),
      eq("E se a parte 2 chegar antes da 1?", 1),
    ],
    [
      "Abre uma conversa no telemóvel e escolhe uma fotografia. Tens o dedo em cima do botão de enviar. Do outro lado está a Inês, à espera. Entre os dois há cabos, antenas e computadores que nunca viste. Se pudesses parar o tempo a meio do envio, onde é que estava a fotografia? Pensa um bocadinho na pergunta. É por aqui que vamos começar.",
      "Dividi a fotografia em três partes e numerei-as. Neste desenho a segunda vai à frente. Pode acontecer? Pode. Quem sabe que falta a primeira? E se nunca chegar? Vamos construir uma resposta a estas perguntas, até conseguirmos seguir uma mensagem inteira e fazer as contas que aparecem nos exames. Quando te fizer uma pergunta, experimenta parar o vídeo e escrever a tua resposta. A seguir fazemos o raciocínio juntos.",
    ],
  ),

  s(
    "Quanto cabe num bit?",
    [
      row("Uma escolha entre duas possibilidades."),
      fig(
        400,
        "As escolhas 0 e 1 abrem duas possibilidades a cada passo.",
        ...[0, 1].map((n) => {
          const x = 460 + 760 * n;
          return (
            line(840, 20, x, 132, "muted") +
            txt(x, 174, String(n), "blue", 64) +
            at(
              1,
              ...[0, 1].map(
                (m) =>
                  line(x, 219, x - 182 + 364 * m, 316, "muted") +
                  txt(x - 182 + 364 * m, 357, `${n}${m}`, "ink", 60),
              ),
            )
          );
        }),
      ),
      eq("2 bits → 2 × 2 = 4 possibilidades", 1),
      row("Com 3 bits, cada uma volta a dividir-se em duas.", 2),
    ],
    [
      "Comecemos pela unidade mais pequena. Quero avisar a Inês se já cheguei a casa. Combinamos que zero significa ainda não e um significa sim. Uma escolha entre estes dois valores é um bit. Sozinho, o um não quer dizer «cheguei». Preciso de combinar o significado com quem o vai receber.",
      "Acrescenta uma segunda escolha, por exemplo, se trouxe as chaves. A seguir a zero posso ter zero ou um. A seguir a um posso ter zero ou um outra vez. Percorre as quatro pontas da árvore. Repara que zero um e um zero contam como respostas diferentes. A ordem importa.",
      "Se acrescentasse uma terceira pergunta de sim ou não, duplicava o número de respostas possíveis. Passava de quatro a oito, ou seja, dois elevado a três. Daqui sai a regra que vamos usar imensas vezes. Com n bits há dois elevado a n padrões diferentes.",
    ],
  ),
  s(
    "Um octeto, oito escolhas",
    [
      fig(
        320,
        "Oito posições binárias com os respetivos pesos.",
        ...[128, 64, 32, 16, 8, 4, 2, 1].map((weight, i) => {
          const x = 140 + 200 * i;
          const one = [1, 3, 6, 7].includes(i);
          return (
            box(x - 86, 50, 172, 140, one ? "blue" : "muted") +
            txt(x, 120, one ? "1" : "0", one ? "blue" : "ink", 88) +
            at(1, txt(x, 262, String(weight), one ? "blue" : "muted", 52))
          );
        }),
      ),
      row("8 bits = 1 octeto = 1 byte (B)"),
      eq("64 + 16 + 2 + 1 = 83", 1),
      row("256 padrões possíveis, de 0 a 255.", 2),
    ],
    [
      "Junta agora oito bits. Chamamos a este grupo um octeto ou, nos sistemas que vamos estudar, um byte. Vou usar B maiúsculo para byte e bit por extenso. Esta sequência pode fazer parte da fotografia. Se a quisermos ler como um número inteiro sem sinal, como é que se faz?",
      "Na escrita decimal tens unidades à direita, depois dezenas, centenas. Aqui a base é dois e cada casa vale o dobro da anterior. Começa pela direita, com um, dois, quatro, oito, e continua a duplicar. Para ler o número, soma só as casas que estão ligadas, as que têm um. Experimenta da direita para a esquerda. Um mais dois, mais dezasseis, mais sessenta e quatro. Oitenta e três.",
      "Há dois elevado a oito, ou seja, duzentos e cinquenta e seis padrões. O primeiro já conta e vale zero. O último, com os oito bits a um, vale duzentos e cinquenta e cinco. Vamos reconhecer esse número quando chegarmos aos endereços.",
    ],
  ),
  q(
    "Consegues escrever 202?",
    [
      row("Usa exatamente oito bits. Começa pelo maior peso que cabe."),
      fig(
        280,
        "Decomposição de 202 nos pesos de um octeto.",
        ...[128, 64, 32, 16, 8, 4, 2, 1].map((w, i) => {
          const x = 140 + 200 * i,
            one = (202 & w) !== 0;
          return (
            txt(x, 55, String(w)) +
            at(
              i < 2 ? 1 : 2,
              box(x - 83, 121, 166, 135, one ? "orange" : "muted"),
              txt(x, 187, one ? "1" : "0", one ? "orange" : "muted", 80),
            )
          );
        }),
      ),
      eq("202 − 128 − 64 = 10", 1),
      eq("10 = 8 + 2", 2),
    ],
    [
      "Vamos inverter o processo. Tens duzentos e dois e queres descobrir o padrão de bits. Tens os pesos à vista. Faz uma pausa, copia a linha e tenta escrever um ou zero por baixo de cada peso. Confirma no fim somando os que escolheste.",
      "Cento e vinte e oito cabe. Escrevo um, retiro esse valor e fico com setenta e quatro. Sessenta e quatro ainda cabe. Escrevo outro um e fico com dez. Daqui em diante não voltes ao valor original. A pergunta é sempre se o peso seguinte cabe no que sobrou.",
      "Trinta e dois e dezasseis são grandes demais, ficam a zero. Uso oito, sobram dois, salto o quatro, uso o dois e já não sobra nada. O último bit é zero. A ler da esquerda para a direita dá um um zero zero, um zero um zero. Se somares os quatro pesos ligados, recuperas duzentos e dois.",
    ],
  ),
  s(
    "Porque é que aparece 0xCA?",
    [
      row("Cada grupo de 4 bits dá um algarismo hexadecimal."),
      fig(
        350,
        "Os dois meios octetos de 202 valem 12 e 10.",
        ...["1100", "1010"].map((bits, i) => {
          const x = 490 + i * 700;
          return (
            txt(x, 62, bits, "blue", 90) +
            at(
              1,
              arrow(x, 135, x, 215, "muted"),
              txt(x, 286, i ? "10  →  A" : "12  →  C", "orange", 66),
            )
          );
        }),
      ),
      row("Depois do 9 vêm A, B, C, D, E e F.", 1),
      eq("0xCA = 12 × 16 + 10 = 202", 2),
    ],
    [
      "Já te deves ter cruzado com números que têm letras pelo meio. Aqui tens os mesmos oito bits, com uma separação ao meio. Cada grupo tem quatro bits, portanto dezasseis valores possíveis. Se tiver um símbolo para cada um, posso escrever o octeto inteiro com dois símbolos. A base dezasseis chama-se hexadecimal.",
      "De zero a nove mantemos os símbolos habituais. A vale dez, B onze, C doze, até F que vale quinze. Lê o grupo da esquerda como um número de quatro bits. Oito mais quatro dá doze, que escrevo C. À direita tenho oito mais dois, que escrevo A.",
      "O prefixo zero xis avisa que a escrita é hexadecimal. Não faz parte do valor. Se tiveres dúvidas, o algarismo da esquerda vale grupos de dezasseis. Doze vezes dezasseis mais dez recupera precisamente o número que tínhamos. Quando virmos bytes de controlo no laboratório, este truque poupa-nos muito trabalho.",
    ],
  ),
  q(
    "Uma fotografia de 3 MB",
    [
      row("Quantos bits é preciso enviar? Usa prefixos decimais."),
      table([
        ["Prefixo", "Fator", "Exemplo"],
        ["quilo (k)", "1 000", "1 kbit"],
        ["mega (M)", "1 000 000", "1 MB"],
        ["giga (G)", "1 000 000 000", "1 Gbit"],
      ]),
      eq("3 × 10⁶ B × 8 bit/B = 24 × 10⁶ bit", 1),
      row("24 Mbit de dados da fotografia.", 1),
    ],
    [
      "O telemóvel diz que a fotografia tem três megabytes. Se cada byte tem oito bits, de quantos bits estamos a falar? Nesta tabela cada degrau multiplica por mil. O símbolo mega vale um milhão. Dez elevado a seis é uma forma compacta de escrever um seguido de seis zeros. Usa esta convenção e faz a conta.",
      "Tenho três milhões de bytes e cada um traz oito bits. São vinte e quatro milhões de bits. Repara como o B de byte desaparece quando multiplico por bits por byte. Esta verificação das unidades vai salvar-nos no exame. Se aparecer MiB, com um i pelo meio, aí são dois elevado a vinte bytes por unidade. Aqui está escrito MB. Ainda só contámos a fotografia. Falta o que a rede vai acrescentar.",
    ],
  ),
  s(
    "Quem entrega a fotografia?",
    [
      fig(
        405,
        "Dois terminais comunicam através de dois routers e três ligações.",
        ...[0, 1, 2].map((i) =>
          arrow(
            191 + 470 * i,
            202,
            545 + 470 * i,
            202,
            ["blue", "orange", "green"][i],
            8,
          ),
        ),
        ...["Tu", "R₁", "R₂", "Inês"].map((t, i) => {
          const x = 135 + 470 * i;
          return (
            dot(x, 202, 40, i === 0 || i === 3 ? "ink" : "muted") +
            txt(x, 86, t, "ink", 62) +
            at(
              1,
              txt(x, 320, i === 0 || i === 3 ? "terminal" : "router", "muted"),
            )
          );
        }),
      ),
      row("Uma ligação une dois vizinhos.", 1),
      eq("3 ligações, 2 routers, 1 percurso", 2),
    ],
    [
      "Os pontos das pontas são os dois telemóveis. Tirei do desenho o serviço que normalmente guardaria a fotografia pelo meio, para já só quero estudar uma viagem entre duas máquinas. A linha da esquerda pode ser uma ligação sem fios. A do meio pode ser uma fibra com centenas de quilómetros. Ao conjunto destes equipamentos e ligações chamamos uma rede.",
      "Chamo terminais aos equipamentos nas pontas. Aos pontos intermédios vou chamar routers. Um router recebe dados por uma ligação, decide por onde os há de mandar a seguir e envia-os por outra ligação. Cada troço entre vizinhos é um salto. Na Internet há muitas redes interligadas por routers.",
      "Passa o dedo pelo desenho. Antes do primeiro router já percorreste uma ligação. Entre os dois percorres a segunda, e para chegar à Inês ainda falta a terceira. Um erro de uma unidade aqui estraga todas as contas de atraso. Conta as linhas.",
    ],
  ),
  s(
    "O que é um pacote?",
    [
      row("Partimos os dados em blocos e damos instruções a cada bloco."),
      fig(
        410,
        "O mesmo volume de dados, primeiro inteiro e depois repartido em pacotes com cabeçalhos.",
        box(240, 15, 1200, 115, "blue"),
        txt(840, 72, "1 200 B da fotografia"),
        ...[0, 1, 2].map((i) =>
          at(
            1,
            box(50 + 545 * i, 253, 90, 120, "orange"),
            txt(95 + 545 * i, 313, "C", "orange"),
            box(140 + 545 * i, 253, 400, 120, "blue"),
            txt(340 + 545 * i, 313, "400 B"),
          ),
        ),
      ),
      row("C é o cabeçalho. Aqui ocupa 20 B por pacote.", 1),
      eq("3 × (20 + 400) = 1 260 B", 2),
    ],
    [
      "Vamos ampliar só mil e duzentos bytes da fotografia. Se eu os enviasse assim, como é que o router saberia o destino? E durante quanto tempo é que outra pessoa teria de esperar se eu ocupasse a ligação com uma fotografia enorme de uma só vez?",
      "Vou cortar este pedaço em três grupos de quatrocentos bytes. À frente de cada grupo ponho um cabeçalho, aqui desenhado maior para se ver bem. Pode trazer o endereço de destino e o comprimento. Ao conjunto chamamos pacote. Há espaço para intercalar pacotes de outras pessoas entre os meus. Qual é o preço?",
      "São três cabeçalhos de vinte bytes. Passam mil duzentos e sessenta bytes para transportar mil e duzentos úteis. Se te perguntar quantos bits úteis entregaste por segundo, conta apenas os dados da aplicação e divide pelo tempo. A esse ritmo chamamos débito útil. Quando perguntar quanto tempo ocupamos o cabo, todos estes bytes contam.",
    ],
  ),
  s(
    "Reservar ou partilhar?",
    [
      fig(
        470,
        "Seis instantes com intervalos reservados vazios e com partilha por pacotes.",
        ...["Circuitos", "Pacotes"].map((v, i) =>
          at(
            i,
            txt(0, 105 + i * 205, v, "ink", 50, "start"),
            ...(i
              ? ["A", "B", "B", "B", "A", "B"]
              : ["A", "B", "livre", "B", "A", "B"]
            ).map((n, j) => {
              const c = n === "A" ? "blue" : n === "B" ? "green" : "muted";
              return (
                box(335 + 212 * j, 46 + i * 205, 200, 118, c) +
                txt(435 + 212 * j, 105 + i * 205, n, c)
              );
            }),
          ),
        ),
        arrow(335, 420, 1600, 420, "muted"),
        txt(1660, 421, "t", "muted"),
      ),
      row("A e B usam a mesma ligação. O tempo avança para a direita."),
      eq("Se A se cala, B pode aproveitar a vez.", 1),
    ],
    [
      "Aqui a linha horizontal já representa tempo. Cada retângulo é um intervalo com a mesma duração. Duas pessoas, A e B, querem enviar dados. Na comutação de circuitos reservamos recursos para cada conversa. Neste exemplo cada pessoa tem uma vez em cada par de intervalos. Olha para o terceiro intervalo. É a vez de A, que não tem nada para enviar, e B continua à espera apesar de ter dados.",
      "Na comutação de pacotes, neste exemplo o próximo pacote disponível pode ocupar esse espaço. B consegue enviar mais um. É a chamada multiplexagem estatística. As pessoas partilham a capacidade conforme a procura. O benefício aparece quando há pausas. O reverso também interessa. Quando todos querem transmitir ao mesmo tempo, alguém espera e pode até faltar espaço para guardar os pacotes.",
    ],
  ),
  s(
    "Como se põem de acordo?",
    [
      row("Que mensagens existem? Em que ordem? Que faço ao recebê-las?"),
      fig(
        520,
        "Um protocolo com pedido, autorização e envio.",
        ...["Tu", "Inês"].map(
          (t, i) =>
            txt(210 + 1260 * i, 46, t) +
            line(210 + 1260 * i, 103, 210 + 1260 * i, 504, "muted", 4),
        ),
        ...[
          "Posso enviar 3 MB?",
          "Sim, tenho espaço.",
          "Aqui vão os dados.",
        ].map((t, i) =>
          at(
            i,
            txt(840, 104 + i * 151, t, i === 1 ? "green" : "blue"),
            arrow(
              i === 1 ? 1470 : 210,
              141 + i * 151,
              i === 1 ? 210 : 1470,
              189 + i * 151,
              i === 1 ? "green" : "blue",
              6,
            ),
          ),
        ),
      ),
      row("Este conjunto de regras é um <b>protocolo</b>.", 2),
    ],
    [
      "Vou inventar uma conversa muito simples. Cada linha vertical pertence a uma pessoa e o tempo corre para baixo. Uma seta começa onde a mensagem sai e acaba onde é recebida. A inclinação lembra-nos que a mensagem demora a chegar. Primeiro pergunto se posso enviar três megabytes.",
      "A Inês verifica o espaço livre e responde que sim. Repara na direção da seta. A resposta só pode sair depois de a pergunta ter chegado.",
      "Com a autorização, envio os dados. Um protocolo define o formato das mensagens, a ordem e as ações a tomar quando há um acontecimento. Para o nosso protocolo funcionar a sério ainda faltam regras. Por exemplo, quanto tempo espero pela resposta? Se não chegar, repito a pergunta? Guarda esta dúvida para o capítulo em que vamos tratar das perdas.",
    ],
  ),
  escolha(
    "Quanto saiu do portátil?",
    "Uma foto de 1 150 B segue no menor número possível de pacotes. Cada um leva até 500 B de dados e mais 20 B de cabeçalho. Sem enchimento, quantos bytes saem?",
    ["1 170 B", "1 190 B", "1 210 B", "1 560 B"],
    "C",
    "Dados por pacote · 500 B, 500 B e 150 B.",
    [
      "Quando vires estas duas barras, tens uma pergunta para resolver antes de continuarmos. Faz uma pausa no vídeo. Escolhe uma letra e escreve uma conta que a justifique. Aqui, quero saber o que o portátil enviou no total, incluindo os cabeçalhos.",
      "Nos dois primeiros pacotes consigo levar mil bytes da fotografia. Ainda faltam cento e cinquenta, que obrigam a abrir um terceiro pacote. Não é preciso ocupar todos os lugares do último.",
      "Levei os mil cento e cinquenta bytes e paguei três cabeçalhos de vinte. Dá mil duzentos e dez. A opção A conta um só cabeçalho. A B esquece o do pacote mais pequeno e a D enche os três pacotes até ao limite. O recetor ainda precisa de saber interpretar cada um desses cabeçalhos.",
    ],
  ),
  s(
    "Uma tarefa em cada camada",
    [
      table(
        [
          ["Camada", "Pergunta a que responde"],
          ["Aplicação (L5)", "O que significa a mensagem?"],
          ["Transporte (L4)", "A que programa a entrego?"],
          ["Rede (L3)", "Como chego à máquina de destino?"],
          ["Ligação de dados (L2)", "Como chego ao vizinho?"],
          ["Física (L1)", "Como represento um bit no meio?"],
        ],
        [0, 0, 1, 2, 3, 4],
      ),
      row("Cada camada usa o serviço da que está por baixo.", 4),
    ],
    [
      "Para escrever uma aplicação de mensagens, não precisas de saber emitir luz numa fibra. Dividimos o trabalho em cinco camadas, numeradas de baixo para cima. A letra L vem de layer, camada em inglês. Começamos no topo. Na aplicação combinamos, por exemplo, que determinada mensagem pede o envio de uma fotografia.",
      "Mas posso ter a conversa aberta e estar a ouvir música ao mesmo tempo. O transporte trata de entregar os dados ao processo certo. Um processo é um programa em execução. Há ainda serviços de transporte que recuperam dados perdidos e repõem a ordem.",
      "A rede trata de levar o pacote através de várias ligações até à máquina de destino. Na Internet o protocolo desta camada chama-se IP, de Internet Protocol. É aqui que os routers tomam decisões. O IP trata cada pacote em separado, sem abrir uma ligação. Não garante que todos cheguem, nem que cheguem por ordem.",
      "Para isso preciso de avançar um salto de cada vez. A camada de ligação de dados trata da entrega entre vizinhos, por exemplo entre o telemóvel e o equipamento que dá acesso à rede sem fios.",
      "Na base está a física, o nível um. Transforma a sequência de bits em variações de luz, de tensão ou de uma onda de rádio. Lê agora de baixo para cima. Cada camada esconde parte do trabalho e oferece um serviço à de cima. É por esta ordem que vamos construir o resto do curso.",
    ],
  ),
  s(
    "Uma mensagem dentro de outra",
    [
      fig(
        620,
        "A aplicação fornece dados. Transporte, rede e ligação acrescentam os seus campos.",
        ...["Mensagem", "Segmento", "Pacote", "Trama"].map((t, i) =>
          at(
            i,
            txt(0, 70 + 155 * i, t, "ink", 48, "start"),
            ...["Ligação", "Rede", "Transp.", "Dados"].map((label, j) =>
              j < 3 - i
                ? ""
                : box(
                    385 + 245 * j,
                    15 + i * 155,
                    j === 3 ? 390 : 245,
                    110,
                    ["orange", "blue", "green", "muted"][j],
                  ) +
                  txt(
                    385 + 245 * j + (j === 3 ? 195 : 122),
                    70 + i * 155,
                    label,
                  ),
            ),
            i === 3
              ? box(1510, 480, 127, 110, "orange") + txt(1574, 535, "Fim")
              : "",
          ),
        ),
      ),
      row("Encapsular é juntar informação de controlo aos dados.", 3),
    ],
    [
      "Segue o retângulo da direita. É a mensagem que a aplicação quer enviar. Vou desenhar os campos sem respeitar os tamanhos reais, só para mostrar o que fica dentro de quê.",
      "O transporte junta o seu cabeçalho, por exemplo para identificar o programa. Quando usamos TCP, um protocolo de transporte que vamos estudar, damos ao resultado o nome de segmento. O nome TCP/IP para a arquitetura da Internet vem destes dois protocolos, o TCP e o IP.",
      "A rede pega no segmento inteiro como dados e acrescenta o cabeçalho IP. Temos um pacote IP, também chamado datagrama IP. É neste cabeçalho que procuramos a máquina de destino.",
      "A camada de ligação envolve o pacote numa trama. Algumas tecnologias juntam também um campo de verificação no fim. A isto chamamos encapsulamento. Na outra ponta tiramos os campos pela ordem inversa. Num router, a trama do primeiro salto acaba e é construída uma nova para o salto seguinte. O pacote segue viagem.",
    ],
  ),
  q(
    "Quem precisa de quem?",
    [
      row(
        "Um router encaminha um pacote. Que serviço usa para o enviar ao vizinho?",
      ),
      opcoes(["Aplicação", "Transporte", "Ligação de dados"], "C", 1),
      row("A rede escolhe o salto. A trama atravessa a ligação.", 1),
      row("E a entrega ao processo certo? É do transporte.", 2),
    ],
    [
      "Aqui tens uma pergunta curta com uma armadilha muito comum. A ação é encaminhar e estamos na camada de rede. Mas lê o verbo da pergunta. Eu quero saber de que serviço a rede precisa. Escolhe uma letra antes de avançarmos.",
      "É a C. Desce um andar na tabela que acabámos de construir. A rede escolheu o vizinho. Precisa agora de uma trama que leve o pacote até ele. A aplicação está lá em cima, longe desta decisão.",
      "Se trocasse as últimas palavras por «entregar ao processo certo», o transporte passava a ser a resposta. Para resolveres estas perguntas, escreve ao lado do enunciado o alcance da tarefa. Vizinho, máquina de destino ou programa. Essa distinção volta quando tivermos vários tipos de endereço na mesma mensagem.",
    ],
  ),
];
