import { photo } from "./principio";
import { s, q, row, eq, table, fig, box, txt, line, arrow, at } from "./kit";

// Original practice paper. Each question must also work on its own in print.
const options = (a: string, b: string, c: string) =>
  row("A · " + a + "<br>B · " + b + "<br>C · " + c);

export default [
  s(
    "Uma prova de treino",
    [
      row("01 a 10   ·   Escolhe uma opção e justifica-a."),
      row("11 a 20   ·   Resolve os problemas no papel."),
      eq("Só depois de escreveres é que avanças."),
      row("Vale um ponto por resposta certa. Assinala as dúvidas.", 1),
    ],
    [
      "Vamos acabar com uma prova de treino. Inventei perguntas novas com a estrutura do exame de janeiro de dois mil e vinte e seis. Nas primeiras dez escolhes uma opção. Nas outras dez vais precisar de papel e de uma calculadora. Há grupos de perguntas sobre a mesma rede. Guarda os resultados intermédios com todas as casas decimais.",
      "Se estiveres a ver o vídeo, faz uma pausa em cada enunciado. Mesmo que tenhas de adivinhar, escreve a razão da escolha. Conta um ponto por resposta certa e desenha um ponto de interrogação ao lado de cada uma em que não conseguiste explicar porquê. São essas que vais querer repetir amanhã.",
    ],
  ),
  q(
    "01 · Quantas fases?",
    [
      row(
        "Uma modulação de fase transporta 96 kbit/s a 24 ksímbolos/s. Todos os símbolos codificam o mesmo número de bits.",
      ),
      options("4 fases", "16 fases", "8 fases"),
      row("96 / 24 = 4 bits por símbolo", 1),
      eq("B · 2⁴ = 16 fases", 2),
    ],
    [
      "Que número de fases distintas precisamos de conseguir transmitir? Lê as duas unidades antes de olhares para as respostas. Queremos um alfabeto de sinais e sabemos quantas letras desse alfabeto enviamos por segundo. Decide e escreve a conta que te levou até lá.",
      "Em cada segundo passam vinte e quatro mil símbolos e noventa e seis mil bits. Os milhares cancelam. Cada símbolo tem de levar quatro bits. A opção A é tentadora porque é o primeiro número que sai da conta.",
      "Mas quatro fases só distinguiam quatro combinações, ou seja, dois bits. Para distinguir todas as palavras de quatro bits, desde quatro zeros até quatro uns, precisamos de dezasseis possibilidades. Marcamos B.",
    ],
  ),
  q(
    "02 · Um erro chega",
    [
      row(
        "Há erros independentes com probabilidade p por bit. Uma trama tem L bits. Qual é a probabilidade de pelo menos um erro?",
      ),
      options("L × p × (1 − p)ᴸ⁻¹", "(1 − p)ᴸ", "1 − (1 − p)ᴸ"),
      row("Todos certos ⇔ L sucessos seguidos.", 1),
      eq("C · FER = 1 − (1 − p)ᴸ", 2),
    ],
    [
      "Quero a probabilidade de a trama chegar com algum bit errado. Escolhe a expressão que serve para qualquer comprimento, mesmo quando vários bits podem falhar na mesma trama.",
      "Se um bit falha com probabilidade p, acerta com probabilidade um menos p. Como os erros são independentes, posso multiplicar essa probabilidade tantas vezes quantos os bits. Obtenho a opção B, que descreve uma trama intacta.",
      "Tudo o que ficou de fora tem pelo menos um erro. Subtraio a um e escolho C. Para verificar, põe p igual a zero. Uma ligação sem erros tem de dar zero tramas com erro. A opção A conta exatamente um erro. Por exemplo, com dois bits que falham de certeza, A dá zero, mas a trama está errada de certeza.",
    ],
  ),
  q(
    "03 · O que se recebeu?",
    [
      row(
        "Entre bandeiras chegaram os octetos 41 7D 5D 7D 5E. O escape 7D indica que se aplica XOR 20 ao octeto seguinte. Tudo em hexadecimal.",
      ),
      options("41 7D 7E", "41 5D 5E", "41 7E 7D"),
      row("41   |   7D 5D → 7D   |   7D 5E → 7E", 1),
      eq("A · Três octetos de dados", 2),
    ],
    [
      "Estamos do lado de quem recebe. Já retirei as duas bandeiras exteriores e mostro só o campo de dados tal como atravessou a ligação. Pega num lápis e separa os grupos que o recetor vai tratar de uma só vez.",
      "O primeiro octeto passa diretamente. O primeiro escape consome o cinco D e troca o bit indicado pela máscara vinte em hexadecimal. Recuperamos sete D. O segundo escape consome o cinco E e recuperamos sete E.",
      "Escolho A. O sete D que acabámos de reconstruir pertence à mensagem. Se o voltássemos a usar como ordem de escape, estaríamos a interpretar duas vezes os mesmos dados. O mesmo se aplica à bandeira recuperada no fim.",
    ],
  ),
  q(
    "04 · Quando a janela dá a volta",
    [
      row(
        "Go-Back-N, números de 0 a 7. As únicas tramas pendentes são as indicadas. Que retransmissões se seguem?",
      ),
      eq("!I(6).!I(7).!I(0).?REJ(7)"),
      options("I(7) e depois I(0)", "I(6), I(7) e I(0)", "Apenas I(7)"),
      row("REJ(7) confirma até 6 e pede para retomar em 7.", 1),
      eq("A · !I(7).!I(0)", 2),
    ],
    [
      "Lê o registo do ponto de vista do emissor. O ponto de exclamação indica envio e o ponto de interrogação indica receção. Faz uma fila com os números pela ordem em que saíram. Que parte dessa fila é que ainda tem de ser enviada outra vez?",
      "A rejeição pede a trama sete. Até à seis está tudo aceite. A seguir à sete já saiu a zero, porque só temos oito valores disponíveis. O zero é aqui o número mais recente.",
      "Em Go-Back-N volto ao primeiro número pedido e repito tudo o que ficou pendente a partir daí. Portanto, sete e zero, opção A. Repetir apenas a sete faria sentido numa recuperação seletiva se a zero já tivesse sido guardada e confirmada.",
    ],
  ),
  q(
    "05 · Há mais gente à espera",
    [
      row(
        "Triplica a taxa média de chegadas a uma fila estável. O comprimento médio L dos pacotes e a capacidade C mantêm-se. O tempo médio de serviço…",
      ),
      options("triplica.", "passa a um terço.", "mantém-se."),
      eq("C · Tempo de serviço = L / C", 1),
      row("O tempo em espera pode aumentar.", 2),
    ],
    [
      "Mesmo depois da mudança admitimos que a fila é estável. Qual das três previsões farias? Escolhe a grandeza que precisas de calcular e explica o efeito da mudança.",
      "O serviço começa quando o pacote passa a ser transmitido. O comprimento médio em bits não mudou e a cada segundo cabe o mesmo número de bits na linha. Logo, o quociente também não mudou. A resposta é C.",
      "É perfeitamente possível que os pacotes passem mais tempo no sistema. Antes de começar a transmissão podem ter de esperar que saiam outros pacotes. É aí que se sente a maior frequência das chegadas.",
    ],
  ),
  q(
    "06 · Portas de saída",
    [
      row(
        "Um switch recebe na porta 2 uma trama para um MAC unicast desconhecido. Portas de acesso ativas. Por onde sai?",
      ),
      table([
        ["Porta", "1", "2", "3", "4"],
        ["VLAN", "10", "10", "20", "10"],
      ]),
      options("1, 2 e 4", "1 e 4", "1, 3 e 4"),
      row("Aprende o MAC de origem na porta 2, na VLAN 10.", 1),
      eq("B · Só sai pelas portas 1 e 4", 2),
    ],
    [
      "O switch tem quatro portas de acesso. Não conhece o destino na tabela de endereços. Que portas vão transmitir uma cópia da trama? Escreve a tua escolha e prepara uma razão para excluir cada uma das outras portas.",
      "A trama entrou pela porta dois. O switch associa o endereço de origem a essa porta, dentro da rede virtual dez. Esta aprendizagem não lhe diz onde fica o destino. Tem de inundar a rede virtual de entrada.",
      "Da lista de portas da VLAN dez retiro a própria entrada. Ficam a um e a quatro, opção B. A três ficou logo de fora porque pertence a outra VLAN. A inundação também respeita essa fronteira.",
    ],
  ),
  q(
    "07 · A pergunta de ARP",
    [
      row(
        "10.1.4.8/24 envia para 10.1.5.9. Só há rota local e por omissão via 10.1.4.1. Sem entradas ARP, o que faz primeiro?",
      ),
      options(
        "Pergunta por 10.1.5.9 em broadcast.",
        "Pergunta por 10.1.4.1 em unicast.",
        "Pergunta por 10.1.4.1 em broadcast.",
      ),
      eq("C · Quem tem 10.1.4.1?", 1),
      row("Depois, o datagrama mantém o destino 10.1.5.9.", 2),
    ],
    [
      "Segue o envio a partir de dez ponto um ponto quatro ponto oito. As opções variam em duas coisas. Que endereço interessa descobrir e a quem chega a pergunta? Escreve as duas partes da decisão.",
      "O destino acaba em cinco ponto nove e a rede local é dez ponto um ponto quatro ponto zero com vinte e quatro bits de prefixo. Preciso de entregar ao router. Ainda desconheço o MAC dessa interface. Pergunto a toda a rede local quem tem aquele endereço IP. Escolho C.",
      "Já com a resposta, ponho o MAC do router como destino da trama. Lá dentro, o destino IP continua a ser a máquina remota. Se tivesses escolhido A, estarias à espera de uma resposta de alguém que nem recebe este broadcast.",
    ],
  ),
  q(
    "08 · Quanto pode sair agora?",
    [
      row(
        "TCP com 5 kB em voo. Chega um ACK que confirma mais 2 kB. Após a atualização, rwnd = 12 kB e cwnd = 8 kB. Sem perdas nem outros limites, quantos dados novos podem sair?",
      ),
      options("3 kB", "9 kB", "5 kB"),
      row("Em voo após o ACK · 5 − 2 = 3 kB", 1),
      eq("C · mín(12, 8) − 3 = 5 kB novos", 2),
    ],
    [
      "Tens uma fotografia do emissor e uma confirmação que acabou de chegar. Calcula o maior envio possível imediatamente depois de ela ser processada. Assume que a aplicação tem dados suficientes.",
      "Dos cinco quilobytes pendentes, dois já ficaram confirmados. Restam três em voo. Este é o valor da primeira opção, mas representa o que ainda está por confirmar.",
      "A mais apertada das janelas permite oito quilobytes em voo. Como lá estão três, posso enviar mais cinco. É a opção C. Os nove da opção B só respeitariam a janela do recetor.",
    ],
  ),
  q(
    "09 · Quem faz as contas?",
    [
      row(
        "Num protocolo de estado das ligações, como obtém cada router os caminhos de menor custo na sua área?",
      ),
      options(
        "Calcula-os a partir do mapa das ligações.",
        "Soma aos custos locais as distâncias anunciadas.",
        "Recebe a árvore calculada pela raiz da área.",
      ),
      eq("A · Cada router usa a sua própria raiz.", 1),
      row("A árvore de A pode ser diferente da árvore de B.", 2),
    ],
    [
      "A topologia já estabilizou e os anúncios chegaram. Aqui interessa distinguir três maneiras de organizar o cálculo. Em que informação se baseia um router e quem fica encarregado de descobrir os caminhos?",
      "Cada um pode executar Dijkstra a partir de si próprio. A escolhe A como origem e B escolhe B. Fico com a primeira opção. A segunda descreve vetores de distância. A terceira pressupõe uma árvore calculada por um único equipamento para os restantes.",
      "O mapa pode ser igual e as árvores diferentes. Pensa num triângulo com custo um nas três arestas. A liga-se diretamente a B e C. B liga-se diretamente a A e C. Uma das duas arestas da árvore mudou, embora o mapa seja o mesmo.",
    ],
  ),
  q(
    "10 · Quando chega a página?",
    [
      row(
        "HTML e três imagens pequenas no mesmo servidor. TCP novo, HTTP/1.1 persistente, sem pipelining. Ignora DNS, TLS e tempos de transmissão.",
      ),
      options("3 RTT", "5 RTT", "8 RTT"),
      row("1 para abrir + 1 para o HTML + 3 para as imagens", 1),
      eq("B · 5 RTT até à última imagem", 2),
    ],
    [
      "Assume um tempo de ida e volta constante e processamento desprezável. Só descobrimos as imagens depois de ler o documento inicial. Desenha uma linha para a ligação e marca cada altura em que temos de ficar à espera da outra ponta.",
      "Abrir a ligação gasta uma ida e volta. Pedir e receber o documento gasta outra. A ligação continua aberta, mas esperamos pela resposta de cada imagem antes de pedir a seguinte. Somamos mais três.",
      "São cinco tempos de ida e volta, opção B. Oito corresponderia a abrir uma ligação nova para cada um dos quatro objetos, em sequência. Três seriam possíveis com pipelining, enviando os três pedidos de imagens de uma vez depois de ler o documento inicial.",
    ],
  ),
  q(
    "11 · Débito sem erros",
    [
      row(
        "Selective Repeat a 1 Mbit/s. Tramas de 500 B, números de 3 bits, propagação de 14 ms por sentido. Confirmações imediatas de duração desprezável. Qual é o débito máximo?",
      ),
      fig(
        225,
        "Linha temporal de transmissão, em milissegundos. A primeira confirmação chega ao fim do ciclo.",
        at(
          1,
          ...[0, 1, 2, 3].map(
            (i) =>
              box(40 + 200 * i, 22, 200, 86) +
              txt(140 + 200 * i, 65, "I(" + i + ")"),
          ),
          line(840, 66, 1640, 66, "muted", 4, true),
          txt(1240, 31, "espera", "muted", 40),
          ...[0, 4, 8, 12, 16, 32].map((n) =>
            txt(40 + 50 * n, 156, String(n), "ink", 40),
          ),
          txt(1400, 157, "tempo (ms)", "muted", 40),
        ),
      ),
      row("W ≤ 4      ·      t = 4 ms      ·      t + 2p = 32 ms", 1),
      eq("4 × 4 000 / 0,032 = 500 kbit/s", 2),
    ],
    [
      "Começamos um grupo de três perguntas sobre a mesma ligação. Conta todos os bits de cada trama entregue uma vez. Queremos o melhor débito possível sem erros. A janela não vem indicada. Usa a numeração para descobrir o maior valor permitido em repetição seletiva.",
      "Três bits dão oito números e podemos ter metade deles em voo. Os quinhentos bytes são quatro mil bits. A um milhão de bits por segundo, cada transmissão dura quatro milésimos de segundo. A primeira confirmação chega aos quatro mais catorze mais catorze. Vês onde a linha fica parada?",
      "Enviamos quatro tramas nos primeiros dezasseis milissegundos e esperamos outros dezasseis. São dezasseis mil bits a cada trinta e dois milissegundos. Em bits por segundo dá quinhentos mil, precisamente metade da capacidade.",
    ],
  ),
  q(
    "12 · A ligação ganha ruído",
    [
      row(
        "SR a 1 Mbit/s, L = 4 000 bits, W = 4, p = 14 ms por sentido. Confirmações ideais. Com BER = 10⁻⁴ e erros independentes, qual é a eficiência no modelo da cadeira?",
      ),
      row(
        "Cada tentativa ocupa o mesmo tempo. Só se repete a trama que falhou.",
      ),
      eq("P(sucesso) = (1 − 10⁻⁴)⁴⁰⁰⁰ ≈ 0,6703", 1),
      eq("S ≈ (16 / 32) × 0,6703 ≈ 33,51 %", 2),
    ],
    [
      "Mantemos a mesma janela. Aqui a letra p representa o tempo de propagação. A probabilidade de errar um bit está indicada por BER. Assumimos confirmações sem erros e o modelo simplificado de repetição seletiva que usámos no capítulo das janelas. Pede-se a eficiência, em percentagem.",
      "Uma trama atravessa a ligação sem erros quando acertamos quatro mil vezes seguidas. Na calculadora, começa por abrir o parêntesis. Um menos dez elevado a menos quatro, fecha o parêntesis e eleva o resultado a quatro mil. Dá cerca de zero vírgula sessenta e sete.",
      "Só transmitimos durante dezasseis dos trinta e dois milissegundos do ciclo. A fração de tentativas bem sucedidas aplica-se a essa metade. Obtemos cerca de trinta e três vírgula cinco por cento. Se te deu sessenta e sete por cento, faltou considerar a espera.",
    ],
  ),
  q(
    "13 · Basta aumentar a janela?",
    [
      row(
        "SR a 1 Mbit/s, tramas de 4 000 bits, p = 14 ms. BER = 10⁻⁴, erros independentes e confirmações ideais. Pretende-se W = 8. Quantos bits de numeração são precisos? E que eficiência se obtém?",
      ),
      row("2ᵏ ≥ 2W = 16", 1),
      eq("São precisos pelo menos 4 bits.", 1),
      row("8 × 4 ms = 32 ms. A janela cobre o ciclo todo.", 2),
      eq("S = 1 × 0,9999⁴⁰⁰⁰ ≈ 67,03 %", 2),
    ],
    [
      "Alguém propõe duplicar a janela. Antes de calcular a nova eficiência, confirma se podemos fazê-lo com o formato original. Mantemos a dimensão total das tramas e o mesmo modelo de erros. Tenta responder às duas partes.",
      "Com três bits, os oito números ficariam todos ocupados numa janela de oito. Como distinguir a repetição de uma trama antiga do início de uma janela nova? Em repetição seletiva precisamos de pelo menos dezasseis números. Com quatro bits já conseguimos.",
      "As oito transmissões seguidas ocupam os trinta e dois milissegundos até chegar a primeira confirmação. Desaparece a espera imposta pela janela. Os erros continuam lá. O teto passa a ser a probabilidade de sucesso de uma tentativa, cerca de sessenta e sete por cento.",
    ],
  ),
  q(
    "14 · Dimensionar uma saída",
    [
      row(
        "Dez entradas enviam 120 kbit/s cada uma para a mesma saída. Qual deve ser a capacidade C para a utilização média ser 75 %?",
      ),
      fig(
        282,
        "Dez fluxos iguais convergem para uma única fila e uma saída de capacidade C.",
        ...Array.from({ length: 10 }, (_, i) =>
          line(140, 12 + 28 * i, 542, 138, "blue", 6),
        ),
        ...[0, 1, 2, 3].map((i) =>
          box(555 + i * 151, 82, 132, 112, i === 3 ? "orange" : "blue"),
        ),
        arrow(1170, 138, 1620, 138, "orange", 9),
        txt(1395, 74, "C", "orange", 56),
      ),
      row("Tráfego agregado = 10 × 120 = 1 200 kbit/s", 1),
      eq("C = 1,2 / 0,75 = 1,6 Mbit/s", 2),
    ],
    [
      "Mudamos de cenário. Todas as entradas convergem para uma única saída, com uma fila sem limite de capacidade. A utilização pretendida é de setenta e cinco por cento. Escreve a expressão antes de fazeres contas e verifica se a capacidade procurada deve ficar acima ou abaixo do tráfego oferecido.",
      "Somamos dez fluxos de cento e vinte quilobits por segundo. O resultado é mil e duzentos quilobits por segundo, ou um vírgula dois megabits por segundo. Esse é o trabalho que chega em média.",
      "Este trabalho ocupa três quartos da capacidade que procuramos. Dividimos por zero vírgula setenta e cinco. Fica um vírgula seis megabits por segundo. Se multiplicássemos, nem sequer teríamos capacidade para escoar o que chega.",
    ],
  ),
  q(
    "15 · Quanto tempo na saída?",
    [
      row(
        "M/M/1. Chegam 1,2 Mbit/s, saem até 1,6 Mbit/s. O comprimento médio é 750 B. Calcula o tempo médio total T e a espera média T<sub>w</sub>.",
      ),
      table(
        [
          ["Taxa", "Cálculo em bit/s ÷ bits", "Pacotes/s"],
          ["λ", "1 200 000 / 6 000", "200"],
          ["μ", "1 600 000 / 6 000", "266,666…"],
        ],
        [1, 1, 1],
      ),
      eq("T = 1 / (μ − λ) = 15 ms", 2),
      row("T<sub>w</sub> = T − 1/μ = 15 − 3,75 = 11,25 ms", 3),
    ],
    [
      "Agora quero dois tempos. Um começa quando o pacote entra no sistema e termina quando o último bit sai. O outro acaba logo que começa a transmissão. Converte primeiro os dois débitos em taxas de pacotes.",
      "Setecentos e cinquenta bytes são seis mil bits. Dividir o débito de chegada por seis mil dá duzentos pacotes por segundo. Dividir a capacidade pelos mesmos seis mil dá oitocentos terços. Guarda a fração para evitar arredondamentos.",
      "A diferença entre as taxas é duzentos terços de pacote por segundo. O inverso dá três sobre duzentos segundos, ou quinze milissegundos no sistema.",
      "Destes quinze, três vírgula setenta e cinco correspondem à transmissão de um pacote médio. Retiro essa parcela. A espera média é onze vírgula vinte e cinco milissegundos. Confirma que é menor do que o total.",
    ],
  ),
  q(
    "16 · Cabem só dois pacotes",
    [
      row(
        "A saída de 1,6 Mbit/s começa vazia. Chega um pacote de 750 B a cada 5 ms, sem variação. Cabem dois, incluindo o que está em serviço. Qual é a probabilidade de perda?",
      ),
      fig(
        225,
        "Chegadas de cinco em cinco milissegundos, com intervalos livres entre serviços.",
        ...[0, 1, 2].map(
          (n) =>
            arrow(90 + n * 500, 7, 90 + n * 500, 70, "blue", 6) +
            txt(90 + n * 500, 193, n * 5 + " ms", "ink", 40),
        ),
        line(90, 142, 1590, 142, "muted", 4),
        at(
          1,
          ...[0, 1, 2].map(
            (n) =>
              box(90 + n * 500, 72, 375, 70, "green") +
              txt(278 + 500 * n, 107, "3,75 ms", "green", 38),
          ),
        ),
      ),
      row("Cada pacote termina 1,25 ms antes da chegada seguinte.", 1),
      eq("D/D/1/2 · Perda = 0 %", 2),
    ],
    [
      "Repara no que mudou. Os pacotes têm agora sempre o mesmo comprimento e o intervalo entre chegadas é rigorosamente constante. A memória é pequena. Antes de procurares uma fórmula de perda, desenha três chegadas consecutivas.",
      "Cada pacote tem seis mil bits. Ocupa a linha durante três vírgula setenta e cinco milissegundos. Aos cinco milissegundos, quando chega o seguinte, já a linha esteve livre durante um vírgula vinte e cinco. O mesmo padrão repete-se sempre.",
      "Nem chegamos a usar o segundo lugar. A perda é zero. Aplicar a distribuição de ocupação de uma M/M/1 com capacidade finita daria uma probabilidade positiva, porque nesse modelo as chegadas se podem concentrar no tempo. Aqui isso está excluído.",
    ],
  ),
  q(
    "17 · Onde cabe a nova LAN?",
    [
      row(
        "A empresa tem 192.0.2.0/25. A rede 192.0.2.32/27 já está ocupada. Qual é o maior bloco CIDR livre para uma única LAN?",
      ),
      fig(
        242,
        "Último octeto dos endereços da empresa. O bloco de 32 a 63 está ocupado.",
        ...[0, 1, 2, 3].map(
          (i) =>
            box(40 + 400 * i, 30, 400, 98, i === 1 ? "red" : "muted") +
            txt(
              240 + 400 * i,
              79,
              i * 32 + " a " + (i * 32 + 31),
              i === 1 ? "red" : "ink",
            ),
        ),
        at(
          1,
          line(840, 156, 1640, 156, "green", 7),
          txt(1240, 201, "64 endereços", "green"),
          txt(640, 201, "ocupado", "red"),
        ),
      ),
      row("Um /26 começa num múltiplo de 64.", 1),
      eq("192.0.2.64/26", 2),
    ],
    [
      "Entramos na parte de endereçamento. A régua mostra o último octeto do bloco que nos deram. É preciso respeitar a rede já atribuída e obter um único prefixo para a nova rede local. Escreve o endereço completo com a barra e o número de bits.",
      "O bloco inicial tem cento e vinte e oito endereços. A zona vermelha reserva trinta e dois deles. Um bloco de sessenta e quatro poderia começar em zero ou em sessenta e quatro. O primeiro invadiria a zona vermelha. O segundo cabe até cento e vinte e sete.",
      "Escolho cento e noventa e dois ponto zero ponto dois ponto sessenta e quatro, barra vinte e seis. Ficam seis bits para variar dentro da rede. Os trinta e dois endereços livres à esquerda pertencem a outro bloco e não podem ser somados a este.",
    ],
  ),
  q(
    "18 · Quantos computadores?",
    [
      row(
        "Na LAN 192.0.2.32/27, a interface do router usa 192.0.2.33. Quantos computadores podem ter endereço próprio?",
      ),
      table(
        [
          ["Último octeto", "Função"],
          ["32", "Rede"],
          ["33", "Router"],
          ["34 a 62", "Computadores"],
          ["63", "Broadcast"],
        ],
        [1, 1, 1, 1, 1],
      ),
      eq("32 − 2 − 1 = 29 computadores", 2),
    ],
    [
      "Voltámos à rede que estava ocupada na pergunta anterior. É a de barra vinte e sete. Faz a conta por dois caminhos. Primeiro marca os endereços que têm uma função especial. Depois conta os que sobram e vê se o resultado coincide.",
      "Com cinco bits livres temos trinta e dois endereços. O primeiro identifica a rede. O último é o broadcast. E há uma interface do router com o endereço trinta e três. Portanto, o primeiro computador recebe o trinta e quatro e o último pode receber o sessenta e dois.",
      "Sessenta e dois menos trinta e quatro mais um dá vinte e nove. Se respondeste trinta, contaste corretamente as interfaces utilizáveis, mas deste ao router um endereço que também querias atribuir a um computador.",
    ],
  ),
  q(
    "19 · O que vê o servidor?",
    [
      row(
        "O router traduz a origem para o IP da sua interface externa. Que par de IP, origem e destino, chega ao servidor?",
      ),
      fig(
        278,
        "Computador atrás de um router com tradução de origem, a contactar um servidor externo.",
        ...[
          ["Cliente", "10.0.0.8"],
          ["Router · exterior", "198.51.100.4"],
          ["Servidor", "203.0.113.9"],
        ].map(
          ([label, ip], i) =>
            txt(245 + i * 595, 49, label, "muted", 44) +
            box(20 + 595 * i, 110, 450, 125, i === 1 ? "orange" : "blue") +
            txt(245 + 595 * i, 173, ip),
        ),
        arrow(478, 173, 604, 173),
        arrow(1072, 173, 1198, 173),
      ),
      row("Antes da tradução · 10.0.0.8 → 203.0.113.9", 1),
      eq("198.51.100.4 → 203.0.113.9", 2),
    ],
    [
      "O servidor recebe um pedido que atravessou o router da empresa. Usamos endereços reservados para exemplos. Quero os dois campos do cabeçalho IP tal como aparecem no servidor. Fixa o sentido do movimento e o ponto de observação antes de copiar números.",
      "Ainda na rede privada, a origem é dez ponto zero ponto zero ponto oito e o destino já é o servidor. É este par que veríamos numa captura feita no cliente, antes de o pacote chegar ao router.",
      "Na saída, o router substitui a origem pelo endereço da sua interface exterior. O destino mantém-se. O servidor envia depois a resposta para o endereço que viu como origem. O router usa o registo da tradução para a entregar ao cliente certo.",
    ],
  ),
  q(
    "20 · Qual é a gateway?",
    [
      row(
        "R recebe três vetores de distâncias para 203.0.113.0/24. Indica o endereço do próximo salto e o custo total.",
      ),
      table([
        ["Vizinho", "Custo até ele", "Custo anunciado"],
        ["10.0.1.2", "2", "11"],
        ["10.0.2.2", "6", "4"],
        ["10.0.3.2", "3", "6"],
      ]),
      row("2 + 11 = 13 &emsp;|&emsp; 6 + 4 = 10 &emsp;|&emsp; 3 + 6 = 9", 1),
      eq("Gateway 10.0.3.2   ·   Custo 9", 2),
    ],
    [
      "Última pergunta. A primeira coluna identifica a interface de cada vizinho do lado de R. A segunda diz quanto custa chegar a esse vizinho. A terceira é o que ele anuncia para a rede pedida. Que entrada é que instalamos na tabela de R?",
      "Cada vizinho fez a conta a partir dele. Para a trazer até R acrescentamos o custo da ligação que nos separa. Na primeira linha obtenho treze, na segunda dez e na terceira nove. O anúncio de quatro parecia excelente, mas chegar a esse vizinho custa seis.",
      "Escolho a terceira linha. A gateway é dez ponto zero ponto três ponto dois e o custo é nove. Confere se escreveste o endereço do vizinho. O prefixo de destino aparece no enunciado e é igual para as três alternativas.",
    ],
  ),
  s(
    "A Inês já viu a fotografia?",
    [
      row(
        "Os 300 bytes chegaram ao TCP da Inês. O servidor recebeu a confirmação. Já sabemos se ela viu a imagem?",
      ),
      fig(
        385,
        "O TCP confirma a receção dos dados. A aplicação ainda tem de os ler e apresentar.",
        box(32, 84, 375, 135),
        txt(220, 151, "Servidor", "blue"),
        box(714, 84, 341, 135),
        txt(885, 151, "TCP da Inês", "blue"),
        arrow(422, 110, 696, 110, "blue", 6),
        txt(557, 60, "300 bytes", "blue", 42),
        arrow(696, 192, 422, 192, "green", 6),
        txt(557, 243, "ACK", "green", 42),
        at(
          1,
          line(1184, 13, 1184, 344, "muted", 5, true),
          txt(895, 301, "Receção confirmada", "green", 40),
        ),
        at(
          2,
          arrow(1065, 146, 1270, 146, "orange", 6),
          photo(1292, 42),
          txt(1454, 301, "Aplicação", "orange", 42),
        ),
      ),
      eq("O ACK confirma bytes. Quem os leu?", 1),
      row("Uma confirmação de leitura já é uma mensagem da aplicação.", 2),
    ],
    [
      "Falta uma última pergunta. Voltamos ao desenho inicial, agora com a fotografia inteira no telemóvel da Inês. Para simplificar, imaginámos uma imagem minúscula, com trezentos bytes. O servidor acabou de receber uma confirmação TCP que cobre todos esses bytes. Pode já pôr um visto de mensagem lida ao lado da fotografia?",
      "Segue a seta verde até ao ponto de partida. Quem a enviou foi o TCP do telemóvel. A Inês podia ter pousado o telemóvel e ido jantar. Até a aplicação podia estar ocupada com outra tarefa. A confirmação diz ao servidor que os bytes chegaram ao transporte do outro lado.",
      "A aplicação ainda tem de ler os bytes e mostrar a fotografia. Para avisar que a conversa foi aberta, pode enviar uma mensagem própria ao servidor. Até esse aviso só prova aquilo que a aplicação decidiu medir. Se conseguires pegar numa confirmação e explicar quem a enviou, a quem e com que significado, já estás a pensar por camadas. Bom estudo e boa sorte no exame!",
    ],
  ),
];
