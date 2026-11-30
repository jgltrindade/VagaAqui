using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using VagaAqui.Application.Common;
using VagaAqui.Application.Interfaces;
using VagaAqui.Domain.Entities;
using VagaAqui.Domain.Enums;

namespace VagaAqui.Infrastructure.Data.Seed;

/// <summary>
/// Dados fictícios para desenvolvimento: empresas, estabelecimentos espalhados pela Grande Florianópolis
/// (de 1 a ~50 km do Centro, para testar todos os raios de busca), vagas variadas e candidatos.
/// Coordenadas fixas: o seed não consulta o serviço de geocodificação.
/// Todas as contas usam o domínio reservado <c>.test</c> e a senha <see cref="Password"/>.
/// </summary>
public sealed class DevelopmentDataSeeder(
    AppDbContext db,
    IPasswordHasher passwordHasher,
    TimeProvider timeProvider,
    ILogger<DevelopmentDataSeeder> logger)
{
    public const string Password = "VagaAqui@2026";
    public const string EmailDomain = "@vagaaqui.test";

    /// <returns><c>true</c> se algum dado foi inserido.</returns>
    public async Task<bool> SeedAsync(CancellationToken cancellationToken = default)
    {
        var createdBase = await SeedBaseAsync(cancellationToken);
        var createdApplications = await SeedApplicationsAsync(cancellationToken);
        if (!createdBase && !createdApplications)
        {
            logger.LogInformation("Dados de desenvolvimento já existem; nada a fazer.");
        }

        return createdBase || createdApplications;
    }

    /// <summary>
    /// Candidaturas (em vários estágios) e favoritos dos candidatos de teste. Etapa separada e
    /// idempotente: também roda em bancos que receberam o seed antes da Etapa 6.
    /// </summary>
    private async Task<bool> SeedApplicationsAsync(CancellationToken cancellationToken)
    {
        // Projeção no SQL: o e-mail vem do User, que não estaria carregado num ToDictionary sobre a entidade.
        var candidates = await db.Candidates
            .Where(c => c.User.Email.EndsWith(EmailDomain))
            .Select(c => new { c.User.Email, c.Id })
            .ToDictionaryAsync(c => c.Email, c => c.Id, cancellationToken);
        if (candidates.Count == 0 || await db.Applications.AnyAsync(a => candidates.Values.Contains(a.CandidateId), cancellationToken))
        {
            return false;
        }

        var jobs = await db.Jobs
            .Where(j => j.Company.User.Email.EndsWith(EmailDomain))
            .Select(j => new { j.Id, j.Title })
            .ToListAsync(cancellationToken);
        int JobId(string title) => jobs.First(j => j.Title == title).Id;
        var now = timeProvider.GetUtcNow().UtcDateTime;

        (string Email, string Job, ApplicationStatus Status, int DaysAgo, string? Message)[] applications =
        [
            ($"candidata.ana{EmailDomain}", "Atendente de balcão", ApplicationStatus.Submitted, 1,
                "Olá! Tenho experiência com atendimento e moro perto da loja do Centro."),
            ($"candidata.ana{EmailDomain}", "Operador(a) de caixa", ApplicationStatus.UnderReview, 4, null),
            ($"candidata.ana{EmailDomain}", "Recepcionista de hotel", ApplicationStatus.InSelection, 9,
                "Tenho inglês intermediário e disponibilidade para a escala 12x36."),
            ($"candidato.bruno{EmailDomain}", "Desenvolvedor(a) .NET júnior", ApplicationStatus.UnderReview, 2,
                "Estou no 5º semestre de Sistemas de Informação e desenvolvo projetos em C#."),
            ($"candidata.carla{EmailDomain}", "Auxiliar de logística", ApplicationStatus.Submitted, 1, null),
            ($"candidata.carla{EmailDomain}", "Camareira(o)", ApplicationStatus.Rejected, 6, null),
        ];

        foreach (var (email, job, status, daysAgo, message) in applications)
        {
            db.Applications.Add(new JobApplication
            {
                CandidateId = candidates[email],
                JobId = JobId(job),
                Status = status,
                Message = message,
                AppliedAt = now.AddDays(-daysAgo),
                StatusUpdatedAt = now.AddDays(-daysAgo / 2.0),
            });
        }

        Favorite[] favorites =
        [
            new() { CandidateId = candidates[$"candidata.ana{EmailDomain}"], JobId = JobId("Confeiteiro(a)"), CreatedAt = now.AddDays(-2) },
            new() { CandidateId = candidates[$"candidato.bruno{EmailDomain}"], JobId = JobId("Analista de marketing digital"), CreatedAt = now.AddDays(-1) },
        ];
        foreach (var favorite in favorites)
        {
            if (!await db.Favorites.AnyAsync(f => f.CandidateId == favorite.CandidateId && f.JobId == favorite.JobId, cancellationToken))
            {
                db.Favorites.Add(favorite);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Seed: {Count} candidaturas e 2 favoritos de exemplo.", applications.Length);
        return true;
    }

    /// <summary>
    /// Empresas (com estabelecimentos e vagas) e candidatos de teste. Incremental por conta: cria só as
    /// que ainda não existem, então empresas acrescentadas ao seed chegam também a bancos já populados,
    /// sem alterar os dados existentes.
    /// </summary>
    private async Task<bool> SeedBaseAsync(CancellationToken cancellationToken)
    {
        var existing = (await db.Users
            .Where(u => u.Email.EndsWith(EmailDomain))
            .Select(u => u.Email)
            .ToListAsync(cancellationToken)).ToHashSet(StringComparer.OrdinalIgnoreCase);
        var newCompanySeeds = CompanySeeds().Where(c => !existing.Contains(c.Email)).ToList();
        var today = BrazilTime.Today(timeProvider);
        var newCandidates = CandidateSeeds("-", today).Where(c => !existing.Contains(c.User.Email)).Select(c => c.User.Email).ToHashSet();
        if (newCompanySeeds.Count == 0 && newCandidates.Count == 0)
        {
            return false;
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var hash = passwordHasher.Hash(Password);

        var companies = newCompanySeeds.Select(seed => BuildCompany(seed, hash)).ToList();
        db.Companies.AddRange(companies);
        await db.SaveChangesAsync(cancellationToken);

        var establishments = companies.SelectMany(c => c.Establishments).ToDictionary(e => e.Name);
        var jobSeeds = JobSeeds().Where(s => establishments.ContainsKey(s.Establishment)).ToList();
        foreach (var seed in jobSeeds)
        {
            var establishment = establishments[seed.Establishment];
            db.Jobs.Add(new Job
            {
                CompanyId = establishment.CompanyId,
                EstablishmentId = establishment.Id,
                CategoryId = seed.CategoryId,
                Title = seed.Title,
                Description = seed.Description,
                Responsibilities = seed.Responsibilities,
                Requirements = seed.Requirements,
                DesirableRequirements = seed.Desirable,
                SalaryMin = seed.SalaryMin,
                SalaryMax = seed.SalaryMax,
                ContractType = seed.Contract,
                WorkSchedule = seed.Schedule,
                Benefits = seed.Benefits,
                ExperienceLevel = seed.Level,
                Status = seed.Status,
                PublishedAt = seed.Status == JobStatus.Draft ? null : now.AddDays(-seed.PublishedDaysAgo),
                ApplicationDeadline = today.AddDays(seed.DeadlineInDays),
            });
        }

        db.Candidates.AddRange(CandidateSeeds(hash, today).Where(c => newCandidates.Contains(c.User.Email)));
        await db.SaveChangesAsync(cancellationToken);

        logger.LogInformation(
            "Seed concluído: {Companies} empresas, {Establishments} estabelecimentos, {Jobs} vagas e {Candidates} candidatos novos. Senha de todas as contas: {Password}",
            companies.Count, establishments.Count, jobSeeds.Count, newCandidates.Count, Password);
        return true;
    }

    private static Company BuildCompany(CompanySeed seed, string passwordHash) => new()
    {
        LegalName = seed.LegalName,
        TradeName = seed.TradeName,
        Description = seed.Description,
        Phone = seed.Phone,
        User = new User { Email = seed.Email, PasswordHash = passwordHash, Role = UserRole.Company },
        Establishments = seed.Establishments.Select(e => new Establishment
        {
            Name = e.Name,
            ZipCode = e.ZipCode,
            Street = e.Street,
            Number = e.Number,
            Neighborhood = e.Neighborhood,
            City = e.City,
            State = "SC",
            Latitude = e.Latitude,
            Longitude = e.Longitude,
        }).ToList(),
    };

    private sealed record EstablishmentSeed(
        string Name, string ZipCode, string Street, string Number, string Neighborhood, string City, decimal Latitude, decimal Longitude);

    private sealed record CompanySeed(
        string Email, string TradeName, string LegalName, string Description, string Phone, EstablishmentSeed[] Establishments);

    private sealed record JobSeed(
        string Establishment,
        int CategoryId,
        string Title,
        ContractType Contract,
        ExperienceLevel Level,
        decimal? SalaryMin,
        decimal? SalaryMax,
        string Schedule,
        string Description,
        string Responsibilities,
        string Requirements,
        string? Desirable,
        string? Benefits,
        int DeadlineInDays = 30,
        int PublishedDaysAgo = 3,
        JobStatus Status = JobStatus.Published);

    private static CompanySeed[] CompanySeeds() =>
    [
        new($"padaria{EmailDomain}", "Padaria Pão da Ilha", "Pão da Ilha Panificadora Ltda",
            "Padaria artesanal com duas lojas na Ilha, conhecida pelo pão de fermentação natural.", "4833330001",
            [
                new("Pão da Ilha — Centro", "88010001", "Rua Felipe Schmidt", "300", "Centro", "Florianópolis", -27.596600m, -48.549900m),
                new("Pão da Ilha — Estreito", "88075001", "Rua Fúlvio Aducci", "850", "Estreito", "Florianópolis", -27.589500m, -48.579500m),
            ]),
        new($"mercado{EmailDomain}", "Mercado Bom Preço", "Bom Preço Comércio de Alimentos Ltda",
            "Rede regional de supermercados de bairro.", "4833330002",
            [
                new("Bom Preço — Trindade", "88036002", "Rua Lauro Linhares", "1200", "Trindade", "Florianópolis", -27.589300m, -48.519700m),
                new("Bom Preço — Kobrasol", "88102000", "Avenida Lédio João Martins", "400", "Kobrasol", "São José", -27.595300m, -48.616800m),
                new("Bom Preço — Canasvieiras", "88054000", "Avenida das Nações", "120", "Canasvieiras", "Florianópolis", -27.430000m, -48.461000m),
            ]),
        new($"clinica{EmailDomain}", "Clínica Vida Plena", "Vida Plena Serviços Médicos Ltda",
            "Clínica multiprofissional com atendimento particular e por convênios.", "4833330003",
            [
                new("Vida Plena — Itacorubi", "88034001", "Rodovia Admar Gonzaga", "1500", "Itacorubi", "Florianópolis", -27.585000m, -48.503000m),
            ]),
        new($"techmar{EmailDomain}", "TechMar Soluções", "TechMar Tecnologia e Sistemas Ltda",
            "Empresa de software que desenvolve sistemas de gestão para o varejo.", "4833330004",
            [
                new("TechMar — Escritório Centro", "88015530", "Rua Bocaiúva", "2000", "Centro", "Florianópolis", -27.587800m, -48.546200m),
            ]),
        new($"hotel{EmailDomain}", "Hotel Brisa do Mar", "Brisa do Mar Hotelaria Ltda",
            "Hotéis à beira-mar no norte e no leste da Ilha.", "4833330005",
            [
                new("Brisa do Mar — Ingleses", "88058500", "Rua das Gaivotas", "500", "Ingleses do Rio Vermelho", "Florianópolis", -27.435500m, -48.396500m),
                new("Brisa do Mar — Lagoa", "88062400", "Avenida das Rendeiras", "900", "Lagoa da Conceição", "Florianópolis", -27.604000m, -48.472000m),
            ]),
        new($"logsul{EmailDomain}", "LogSul Transportes", "LogSul Transportes e Logística Ltda",
            "Transportadora com centros de distribuição na região metropolitana.", "4833330006",
            [
                new("LogSul — CD Palhoça", "88130000", "Avenida Barão do Rio Branco", "700", "Centro", "Palhoça", -27.645000m, -48.669000m),
                new("LogSul — CD Biguaçu", "88160000", "Rua Getúlio Vargas", "300", "Centro", "Biguaçu", -27.494500m, -48.659000m),
            ]),
        new($"escola{EmailDomain}", "Escola Aprender Mais", "Aprender Mais Educação Infantil Ltda",
            "Escola de educação infantil e ensino fundamental.", "4833330007",
            [
                new("Aprender Mais — Campeche", "88063000", "Avenida Pequeno Príncipe", "1100", "Campeche", "Florianópolis", -27.683000m, -48.490000m),
            ]),
        new($"construtora{EmailDomain}", "Construtora Horizonte", "Horizonte Engenharia e Construções Ltda",
            "Construtora de obras residenciais no litoral catarinense.", "4833330008",
            [
                new("Horizonte — Obra Tijucas", "88200000", "Rua Coronel Büchele", "200", "Centro", "Tijucas", -27.241000m, -48.633500m),
                new("Horizonte — Obra Garopaba", "88495000", "Rua João Orestes de Araújo", "150", "Centro", "Garopaba", -28.026200m, -48.618800m),
            ]),

        // Ampliação: mais bairros da Ilha e cidades da Grande Florianópolis. Coordenadas obtidas pela
        // geocodificação da própria API (Nominatim) a partir dos endereços.
        new($"farmacia{EmailDomain}", "Farmácia Saúde Já", "Saúde Já Comércio de Medicamentos Ltda",
            "Rede de farmácias de bairro com atendimento farmacêutico.", "4833330009",
            [
                new("Saúde Já — Campinas", "88101001", "Avenida Presidente Kennedy", "1000", "Campinas", "São José", -27.600446m, -48.608525m),
                new("Saúde Já — Saco dos Limões", "88045520", "Rua João Motta Espezim", "450", "Saco dos Limões", "Florianópolis", -27.608005m, -48.533822m),
                new("Saúde Já — Pedra Branca", "88137074", "Avenida Pedra Branca", "25", "Cidade Universitária Pedra Branca", "Palhoça", -27.618590m, -48.683235m),
            ]),
        new($"autocenter{EmailDomain}", "Auto Center Rota Sul", "Rota Sul Serviços Automotivos Ltda",
            "Oficinas de manutenção automotiva, pneus e alinhamento.", "4833330010",
            [
                new("Rota Sul — Barreiros", "88095700", "Avenida Leoberto Leal", "1300", "Barreiros", "São José", -27.573214m, -48.601700m),
                new("Rota Sul — Pagani", "88132189", "Avenida Atílio Pedro Pagani", "800", "Pagani", "Palhoça", -27.640950m, -48.685937m),
            ]),
        new($"contabil{EmailDomain}", "Ilha Fiscal Contabilidade", "Ilha Fiscal Serviços Contábeis Ltda",
            "Escritório de contabilidade para pequenas e médias empresas.", "4833330011",
            [
                new("Ilha Fiscal — Agronômica", "88025510", "Rua Delminda Silveira", "600", "Agronômica", "Florianópolis", -27.574576m, -48.532697m),
            ]),
        new($"pousada{EmailDomain}", "Pousadas Recanto do Sol", "Recanto do Sol Hospedagem Ltda",
            "Pousadas na praia e nas termas da região.", "4833330012",
            [
                new("Recanto do Sol — Barra da Lagoa", "88061300", "Rua Altamiro Barcelos Dutra", "1200", "Barra da Lagoa", "Florianópolis", -27.578771m, -48.433020m),
                new("Recanto do Sol — Jurerê", "88053300", "Avenida dos Búzios", "1700", "Jurerê", "Florianópolis", -27.438062m, -48.508833m),
                new("Recanto do Sol — Caldas da Imperatriz", "88140000", "Estrada Geral Caldas da Imperatriz", "1500", "Caldas da Imperatriz", "Santo Amaro da Imperatriz", -27.713881m, -48.807477m),
            ]),
        new($"academia{EmailDomain}", "Academia Movimento", "Movimento Atividades Físicas Ltda",
            "Academias de musculação, funcional e natação.", "4833330013",
            [
                new("Movimento — Córrego Grande", "88037001", "Rua João Pio Duarte Silva", "300", "Córrego Grande", "Florianópolis", -27.600922m, -48.502936m),
                new("Movimento — Coqueiros", "88080700", "Rua Desembargador Pedro Silva", "2500", "Coqueiros", "Florianópolis", -27.612695m, -48.583375m),
            ]),
        new($"alimentos{EmailDomain}", "Colônia Alimentos", "Colônia Indústria de Alimentos Ltda",
            "Indústria de alimentos coloniais: conservas, geleias e embutidos.", "4833330014",
            [
                new("Colônia — Fábrica Antônio Carlos", "88180000", "Rua Antônio José Zimmermann", "500", "Centro", "Antônio Carlos", -27.521095m, -48.799191m),
                new("Colônia — CD Tijuquinhas", "88168610", "Rodovia Governador Mário Covas", "3000", "Tijuquinhas", "Governador Celso Ramos", -27.394781m, -48.630877m),
            ]),
        new($"restaurante{EmailDomain}", "Restaurante Maré Alta", "Maré Alta Gastronomia Ltda",
            "Restaurantes de frutos do mar e buffet por quilo.", "4833330015",
            [
                new("Maré Alta — Ribeirão da Ilha", "88064002", "Rodovia Baldicero Filomeno", "5000", "Ribeirão da Ilha", "Florianópolis", -27.773411m, -48.574586m),
                new("Maré Alta — Capoeiras", "88070101", "Rua Santos Saraiva", "900", "Capoeiras", "Florianópolis", -27.597377m, -48.584175m),
            ]),
    ];

    private static List<JobSeed> JobSeeds() =>
    [
        new("Pão da Ilha — Centro", 4, "Padeiro(a)", ContractType.Clt, ExperienceLevel.Junior, 2400, 2900,
            "44h semanais, escala 6x1, início às 5h",
            "Buscamos padeiro(a) para a produção diária de pães artesanais e de fermentação natural.",
            "Preparar massas, controlar a fermentação e assar os pães; organizar a produção conforme a demanda; manter a cozinha limpa.",
            "Experiência com panificação; disponibilidade para o início da manhã.",
            "Curso de panificação.", "Vale-transporte, refeição no local e cesta básica."),
        new("Pão da Ilha — Centro", 2, "Atendente de balcão", ContractType.Clt, ExperienceLevel.NoExperience, 1700, 1900,
            "44h semanais, escala 6x1",
            "Vaga para atendimento ao cliente no balcão e no caixa da loja do Centro.",
            "Atender clientes; organizar a vitrine; operar o caixa.",
            "Ensino médio completo; gostar de lidar com pessoas.",
            null, "Vale-transporte e refeição no local.", PublishedDaysAgo: 1),
        new("Pão da Ilha — Estreito", 4, "Confeiteiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2800, 3400,
            "44h semanais, segunda a sábado",
            "Produção de bolos, tortas e doces finos para a loja do Estreito.",
            "Preparar recheios e coberturas; montar e decorar bolos; controlar o estoque de insumos.",
            "Experiência comprovada em confeitaria.",
            "Conhecimento em confeitaria sem glúten.", "Vale-transporte, refeição e plano odontológico.", PublishedDaysAgo: 6),
        new("Bom Preço — Trindade", 3, "Operador(a) de caixa", ContractType.Clt, ExperienceLevel.NoExperience, 1650, 1800,
            "44h semanais, escala 6x1",
            "Operador(a) de caixa para o supermercado da Trindade, próximo à UFSC.",
            "Registrar compras; receber pagamentos; atender clientes com cordialidade.",
            "Ensino médio completo.", null, "Vale-transporte, vale-alimentação e desconto nas compras."),
        new("Bom Preço — Trindade", 3, "Repositor(a) de mercadorias", ContractType.Temporary, ExperienceLevel.Auxiliary, 1600, null,
            "44h semanais por 3 meses",
            "Contratação temporária para o período de alta temporada.",
            "Repor produtos nas gôndolas; conferir validade; organizar o depósito.",
            "Disponibilidade imediata.", null, "Vale-transporte.", DeadlineInDays: 10),
        new("Bom Preço — Kobrasol", 1, "Assistente administrativo", ContractType.Clt, ExperienceLevel.Assistant, 2200, 2600,
            "40h semanais, segunda a sexta, 8h às 17h",
            "Apoio às rotinas administrativas da loja de São José.",
            "Lançar notas fiscais; controlar planilhas; apoiar o RH com documentos de admissão.",
            "Ensino médio completo; pacote Office.", "Curso técnico em administração.",
            "Vale-transporte, vale-alimentação e plano de saúde.", PublishedDaysAgo: 8),
        new("Bom Preço — Canasvieiras", 3, "Açougueiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2500, 3000,
            "44h semanais, escala 6x1",
            "Profissional para o açougue da loja de Canasvieiras.",
            "Cortar e embalar carnes; atender clientes; manter a higiene do setor.",
            "Experiência como açougueiro(a).", null, "Vale-transporte e vale-alimentação.", PublishedDaysAgo: 2),
        new("Vida Plena — Itacorubi", 5, "Técnico(a) de enfermagem", ContractType.Clt, ExperienceLevel.Technician, 2600, 3100,
            "Escala 12x36, diurno",
            "Técnico(a) de enfermagem para atendimento ambulatorial.",
            "Realizar procedimentos de enfermagem; acolher pacientes; registrar atendimentos no prontuário.",
            "Curso técnico em enfermagem e registro ativo no COREN.", "Experiência em clínica.",
            "Plano de saúde, vale-transporte e refeição."),
        new("Vida Plena — Itacorubi", 2, "Recepcionista", ContractType.Clt, ExperienceLevel.NoExperience, 1800, 2000,
            "40h semanais, segunda a sexta",
            "Recepção de pacientes e agendamento de consultas.",
            "Recepcionar pacientes; agendar consultas; confirmar atendimentos por telefone.",
            "Ensino médio completo; boa comunicação.", null, "Vale-transporte e plano de saúde.", Status: JobStatus.Paused),
        new("TechMar — Escritório Centro", 7, "Desenvolvedor(a) .NET júnior", ContractType.Clt, ExperienceLevel.Junior, 3500, 4500,
            "40h semanais, segunda a sexta, presencial",
            "Desenvolvimento e manutenção de APIs em C# para nossos sistemas de gestão.",
            "Implementar funcionalidades em ASP.NET Core; escrever testes; participar de revisões de código.",
            "Conhecimento em C#, SQL e Git.", "Experiência com Angular.",
            "Vale-refeição, plano de saúde e auxílio educação."),
        new("TechMar — Escritório Centro", 7, "Estágio em suporte técnico", ContractType.Internship, ExperienceLevel.Internship, 1400, null,
            "30h semanais, 13h às 19h",
            "Estágio em suporte aos clientes dos nossos sistemas.",
            "Atender chamados; registrar dúvidas e problemas; apoiar a implantação de sistemas.",
            "Cursando Sistemas de Informação, Ciência da Computação ou áreas afins.", null,
            "Bolsa-auxílio e vale-transporte.", Status: JobStatus.Draft),
        new("TechMar — Escritório Centro", 16, "Analista de marketing digital", ContractType.Pj, ExperienceLevel.Analyst, 4000, 5500,
            "40h semanais, segunda a sexta",
            "Planejamento e execução de campanhas digitais para nossos produtos.",
            "Gerenciar redes sociais e anúncios; analisar métricas; produzir conteúdo.",
            "Experiência com gestão de tráfego pago.", null, null, PublishedDaysAgo: 12),
        new("Brisa do Mar — Ingleses", 13, "Recepcionista de hotel", ContractType.Clt, ExperienceLevel.Junior, 2000, 2400,
            "Escala 12x36",
            "Recepção de hóspedes no hotel dos Ingleses.",
            "Realizar check-in e check-out; atender hóspedes; controlar reservas.",
            "Inglês ou espanhol intermediário.", "Experiência em hotelaria.", "Refeição no local e vale-transporte."),
        new("Brisa do Mar — Ingleses", 11, "Camareira(o)", ContractType.Temporary, ExperienceLevel.NoExperience, 1700, null,
            "44h semanais durante a temporada",
            "Contratação temporária para o verão.",
            "Arrumar e higienizar apartamentos; repor enxoval e amenidades.",
            "Disponibilidade aos finais de semana.", null, "Refeição no local e vale-transporte.", DeadlineInDays: 15),
        new("Brisa do Mar — Lagoa", 4, "Cozinheiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2700, 3200,
            "44h semanais, escala 6x1",
            "Cozinheiro(a) para o restaurante do hotel na Lagoa da Conceição.",
            "Preparar pratos do cardápio; controlar estoque; seguir as normas de segurança alimentar.",
            "Experiência em cozinha de restaurante.", "Conhecimento em frutos do mar.", "Refeição no local e vale-transporte."),
        new("Brisa do Mar — Lagoa", 13, "Garçom/Garçonete", ContractType.SelfEmployed, ExperienceLevel.Junior, null, null,
            "Finais de semana e feriados",
            "Atendimento no restaurante do hotel em eventos e finais de semana.",
            "Atender mesas; servir pratos e bebidas; organizar o salão.",
            "Experiência em atendimento.", null, null, DeadlineInDays: -5, PublishedDaysAgo: 40),
        new("LogSul — CD Palhoça", 8, "Motorista de caminhão (CNH E)", ContractType.Clt, ExperienceLevel.Senior, 4200, 5200,
            "44h semanais, rotas regionais",
            "Motorista para entregas na Grande Florianópolis e litoral.",
            "Conduzir caminhão nas rotas definidas; conferir cargas; zelar pelo veículo.",
            "CNH categoria E e curso MOPP.", null, "Plano de saúde, seguro de vida e refeição."),
        new("LogSul — CD Palhoça", 8, "Auxiliar de logística", ContractType.Clt, ExperienceLevel.Auxiliary, 1800, 2100,
            "44h semanais, turno da noite",
            "Auxiliar para separação e conferência de pedidos.",
            "Separar pedidos; conferir notas; carregar e descarregar caminhões.",
            "Ensino fundamental completo.", null, "Adicional noturno, vale-transporte e refeição.", PublishedDaysAgo: 5),
        new("LogSul — CD Biguaçu", 10, "Operador(a) de empilhadeira", ContractType.Clt, ExperienceLevel.Junior, 2400, 2700,
            "44h semanais",
            "Operação de empilhadeira no centro de distribuição de Biguaçu.",
            "Movimentar e armazenar cargas; controlar o inventário; seguir normas de segurança.",
            "Curso de operador de empilhadeira válido.", null, "Vale-transporte e refeição."),
        new("Aprender Mais — Campeche", 6, "Professor(a) de educação infantil", ContractType.Clt, ExperienceLevel.MidLevel, 3000, 3600,
            "30h semanais, período matutino",
            "Professor(a) regente para turma de 4 anos.",
            "Planejar e conduzir atividades pedagógicas; acompanhar o desenvolvimento das crianças; conversar com as famílias.",
            "Licenciatura em Pedagogia.", "Pós-graduação em educação infantil.", "Bolsa de estudos para filhos e vale-transporte."),
        new("Aprender Mais — Campeche", 11, "Auxiliar de serviços gerais", ContractType.Clt, ExperienceLevel.Auxiliary, 1600, 1750,
            "44h semanais",
            "Limpeza e conservação das instalações da escola.",
            "Higienizar salas e banheiros; apoiar a organização de eventos.",
            "Ensino fundamental.", null, "Vale-transporte.", Status: JobStatus.Closed),
        new("Horizonte — Obra Tijucas", 9, "Pedreiro(a)", ContractType.Clt, ExperienceLevel.MidLevel, 2800, 3500,
            "44h semanais, segunda a sexta",
            "Pedreiro(a) para obra residencial em Tijucas.",
            "Executar alvenaria, reboco e assentamento de pisos conforme o projeto.",
            "Experiência comprovada em construção civil.", null, "Vale-transporte, café da manhã e almoço."),
        new("Horizonte — Obra Garopaba", 9, "Mestre de obras", ContractType.Clt, ExperienceLevel.Specialist, 6000, 8000,
            "44h semanais",
            "Responsável pela execução da obra residencial em Garopaba.",
            "Coordenar equipes; controlar cronograma e materiais; garantir a segurança da obra.",
            "Experiência como mestre de obras em obras residenciais.", "Curso técnico em edificações.",
            "Plano de saúde, veículo da empresa e refeição.", PublishedDaysAgo: 9),

        // Ampliação da Grande Florianópolis (títulos únicos: as candidaturas de exemplo localizam vagas pelo título).
        new("Saúde Já — Campinas", 5, "Farmacêutico(a)", ContractType.Clt, ExperienceLevel.MidLevel, 5200, 6200,
            "44h semanais, escala 6x1",
            "Farmacêutico(a) para a loja de Campinas, em São José.",
            "Dispensar medicamentos; orientar clientes; controlar medicamentos sujeitos a controle especial.",
            "Graduação em Farmácia e registro ativo no CRF-SC.", "Experiência em drogaria.",
            "Vale-alimentação, plano de saúde e desconto em medicamentos.", PublishedDaysAgo: 2),
        new("Saúde Já — Campinas", 3, "Balconista de farmácia", ContractType.Clt, ExperienceLevel.Auxiliary, 1800, 2100,
            "44h semanais, escala 6x1",
            "Atendimento no balcão e organização da loja.",
            "Atender clientes; repor produtos; apoiar o farmacêutico na separação de pedidos.",
            "Ensino médio completo.", null, "Vale-transporte e vale-alimentação.", PublishedDaysAgo: 1),
        new("Saúde Já — Saco dos Limões", 2, "Atendente de farmácia", ContractType.Clt, ExperienceLevel.NoExperience, 1750, 1950,
            "44h semanais, turno da tarde",
            "Primeiro emprego bem-vindo: treinamos para o atendimento em farmácia.",
            "Atender clientes no balcão e no caixa; registrar entregas; manter a loja organizada.",
            "Ensino médio completo.", null, "Vale-transporte e vale-alimentação.", PublishedDaysAgo: 4),
        new("Saúde Já — Pedra Branca", 8, "Estoquista", ContractType.Clt, ExperienceLevel.Auxiliary, 1800, 2000,
            "44h semanais",
            "Controle de estoque da loja da Pedra Branca.",
            "Receber e conferir mercadorias; organizar o estoque; controlar validades.",
            "Ensino fundamental completo.", null, "Vale-transporte e refeição."),
        new("Saúde Já — Pedra Branca", 3, "Gerente de loja", ContractType.Clt, ExperienceLevel.Manager, 5500, 7000,
            "44h semanais",
            "Gestão da equipe e dos resultados da loja da Pedra Branca, em Palhoça.",
            "Liderar a equipe; acompanhar metas e indicadores; garantir a qualidade do atendimento.",
            "Experiência em gestão de varejo.", "Experiência no ramo farmacêutico.",
            "Plano de saúde, participação nos resultados e vale-alimentação.", PublishedDaysAgo: 10),
        new("Rota Sul — Barreiros", 9, "Mecânico(a) automotivo", ContractType.Clt, ExperienceLevel.MidLevel, 3200, 4000,
            "44h semanais, segunda a sábado",
            "Mecânico(a) para manutenção preventiva e corretiva de veículos leves.",
            "Diagnosticar falhas; trocar peças; executar revisões conforme o manual do fabricante.",
            "Experiência em mecânica de veículos leves.", "Curso técnico em mecânica.",
            "Vale-transporte, refeição e comissão por serviço."),
        new("Rota Sul — Barreiros", 3, "Consultor(a) de vendas de peças", ContractType.Clt, ExperienceLevel.Junior, 2200, 3000,
            "44h semanais",
            "Venda de peças, pneus e serviços no balcão da oficina.",
            "Atender clientes; fazer orçamentos; acompanhar pedidos com fornecedores.",
            "Experiência com vendas.", "Conhecimento em peças automotivas.", "Comissão sobre vendas e vale-transporte.", PublishedDaysAgo: 6),
        new("Rota Sul — Pagani", 9, "Auxiliar de mecânico", ContractType.Clt, ExperienceLevel.Auxiliary, 1900, 2200,
            "44h semanais",
            "Apoio aos mecânicos da unidade do Pagani, em Palhoça.",
            "Separar ferramentas e peças; lavar componentes; auxiliar em trocas de óleo e pneus.",
            "Interesse em aprender mecânica.", null, "Vale-transporte e refeição.", PublishedDaysAgo: 2),
        new("Rota Sul — Pagani", 9, "Supervisor(a) de oficina", ContractType.Clt, ExperienceLevel.Supervisor, 4500, 5500,
            "44h semanais",
            "Supervisão da equipe e da agenda de serviços da oficina.",
            "Distribuir serviços; controlar prazos e qualidade; atender clientes em casos especiais.",
            "Experiência como mecânico e liderança de equipe.", null,
            "Plano de saúde, refeição e bônus por metas.", PublishedDaysAgo: 7),
        new("Ilha Fiscal — Agronômica", 14, "Assistente contábil", ContractType.Clt, ExperienceLevel.Assistant, 2600, 3000,
            "40h semanais, segunda a sexta",
            "Apoio às rotinas contábeis de empresas clientes.",
            "Lançar documentos; conciliar contas; organizar arquivos fiscais.",
            "Cursando Ciências Contábeis ou técnico em contabilidade.", null,
            "Vale-refeição, plano de saúde e auxílio educação."),
        new("Ilha Fiscal — Agronômica", 14, "Analista fiscal", ContractType.Clt, ExperienceLevel.Analyst, 4200, 5000,
            "40h semanais, segunda a sexta",
            "Apuração de tributos e obrigações acessórias de empresas do Simples e do Lucro Presumido.",
            "Apurar impostos; transmitir obrigações acessórias; atender dúvidas dos clientes.",
            "Formação em Ciências Contábeis e experiência na área fiscal.", "Conhecimento em Reforma Tributária.",
            "Vale-refeição, plano de saúde e horário flexível.", PublishedDaysAgo: 5),
        new("Ilha Fiscal — Agronômica", 1, "Coordenador(a) de departamento pessoal", ContractType.Clt, ExperienceLevel.Coordinator, 6000, 7500,
            "40h semanais, segunda a sexta",
            "Coordenação da equipe de departamento pessoal.",
            "Coordenar folha de pagamento, admissões e rescisões; revisar o eSocial; orientar clientes.",
            "Experiência em departamento pessoal e liderança.", null,
            "Plano de saúde, vale-refeição e participação nos lucros.", PublishedDaysAgo: 11),
        new("Recanto do Sol — Barra da Lagoa", 13, "Recepcionista bilíngue", ContractType.Temporary, ExperienceLevel.Junior, 2100, 2500,
            "Escala 12x36 durante a temporada",
            "Recepção de hóspedes estrangeiros na temporada de verão.",
            "Realizar check-in e check-out; dar informações turísticas; controlar reservas.",
            "Espanhol ou inglês fluente.", null, "Refeição no local e vale-transporte.", DeadlineInDays: 12),
        new("Recanto do Sol — Jurerê", 4, "Auxiliar de cozinha", ContractType.Temporary, ExperienceLevel.Auxiliary, 1800, null,
            "44h semanais durante a temporada",
            "Apoio à cozinha do café da manhã da pousada.",
            "Preparar alimentos simples; repor o buffet; higienizar utensílios.",
            "Disponibilidade aos finais de semana.", null, "Refeição no local e vale-transporte.", DeadlineInDays: 14),
        new("Recanto do Sol — Jurerê", 13, "Governanta", ContractType.Clt, ExperienceLevel.Supervisor, 3200, 3800,
            "44h semanais",
            "Responsável pela equipe de arrumação e pela conservação dos apartamentos.",
            "Organizar escalas da arrumação; inspecionar apartamentos; controlar enxoval.",
            "Experiência em governança hoteleira.", null, "Refeição no local e plano de saúde.", PublishedDaysAgo: 4),
        new("Recanto do Sol — Caldas da Imperatriz", 12, "Massoterapeuta", ContractType.SelfEmployed, ExperienceLevel.Technician, null, null,
            "Sextas a domingos",
            "Atendimento no espaço de bem-estar da pousada nas termas.",
            "Realizar massagens relaxantes e terapêuticas; organizar a agenda de atendimentos.",
            "Formação em massoterapia.", "Experiência com pedras quentes e drenagem.", null, PublishedDaysAgo: 8),
        new("Movimento — Córrego Grande", 6, "Professor(a) de educação física", ContractType.Clt, ExperienceLevel.Junior, 2800, 3300,
            "30h semanais, manhã e noite",
            "Professor(a) para musculação e aulas coletivas.",
            "Montar treinos; acompanhar alunos na sala de musculação; conduzir aulas de funcional.",
            "Graduação em Educação Física e registro no CREF.", null, "Plano de academia para dependentes e vale-transporte."),
        new("Movimento — Córrego Grande", 2, "Recepcionista de academia", ContractType.Clt, ExperienceLevel.NoExperience, 1800, 2000,
            "44h semanais, turno da noite",
            "Recepção e atendimento aos alunos.",
            "Recepcionar alunos; vender planos; controlar o acesso.",
            "Ensino médio completo.", null, "Plano de academia e vale-transporte.", PublishedDaysAgo: 2),
        new("Movimento — Coqueiros", 6, "Instrutor(a) de natação", ContractType.Pj, ExperienceLevel.MidLevel, 3000, 3800,
            "25h semanais",
            "Aulas de natação para crianças e adultos.",
            "Planejar e conduzir aulas; acompanhar a evolução dos alunos; zelar pela segurança na piscina.",
            "Graduação em Educação Física e experiência com natação.", null, null, PublishedDaysAgo: 9),
        new("Colônia — Fábrica Antônio Carlos", 10, "Operador(a) de produção", ContractType.Clt, ExperienceLevel.NoExperience, 1900, 2200,
            "44h semanais, turno da manhã",
            "Produção de conservas e geleias na fábrica de Antônio Carlos.",
            "Operar máquinas de envase; seguir as boas práticas de fabricação; registrar a produção.",
            "Ensino fundamental completo.", null, "Transporte fretado, refeição e cesta básica."),
        new("Colônia — Fábrica Antônio Carlos", 15, "Técnico(a) em segurança do trabalho", ContractType.Clt, ExperienceLevel.Technician, 3500, 4200,
            "44h semanais",
            "Segurança do trabalho na fábrica e no centro de distribuição.",
            "Fazer inspeções; treinar equipes; acompanhar o uso de EPIs e investigar incidentes.",
            "Curso técnico em segurança do trabalho e registro no MTE.", null,
            "Transporte fretado, refeição e plano de saúde.", PublishedDaysAgo: 5),
        new("Colônia — Fábrica Antônio Carlos", 10, "Analista de qualidade", ContractType.Clt, ExperienceLevel.Analyst, 4000, 4800,
            "40h semanais",
            "Controle de qualidade da produção de alimentos.",
            "Analisar amostras; manter os registros de qualidade; apoiar auditorias sanitárias.",
            "Formação em Engenharia de Alimentos, Química ou áreas afins.", "Conhecimento em APPCC.",
            "Transporte fretado, refeição e plano de saúde.", PublishedDaysAgo: 13),
        new("Colônia — CD Tijuquinhas", 8, "Conferente de carga", ContractType.Clt, ExperienceLevel.Junior, 2200, 2500,
            "44h semanais",
            "Conferência de cargas no centro de distribuição de Governador Celso Ramos.",
            "Conferir notas e volumes; registrar divergências; organizar a expedição.",
            "Ensino médio completo e experiência com conferência.", null, "Vale-transporte e refeição.", PublishedDaysAgo: 3),
        new("Colônia — CD Tijuquinhas", 8, "Motorista de entregas (CNH D)", ContractType.Clt, ExperienceLevel.MidLevel, 3200, 3800,
            "44h semanais",
            "Entregas para mercados e restaurantes da Grande Florianópolis.",
            "Conduzir o caminhão de entregas; conferir mercadorias com os clientes; zelar pelo veículo.",
            "CNH categoria D.", null, "Refeição, plano de saúde e seguro de vida.", Status: JobStatus.Paused),
        new("Maré Alta — Ribeirão da Ilha", 4, "Chef de cozinha", ContractType.Clt, ExperienceLevel.Specialist, 5500, 7000,
            "44h semanais, terça a domingo",
            "Chef para o restaurante de frutos do mar no Ribeirão da Ilha.",
            "Criar e padronizar o cardápio; liderar a cozinha; controlar custos e fornecedores.",
            "Experiência como chef em restaurante.", "Especialização em frutos do mar e ostras.",
            "Refeição no local e participação nos resultados.", PublishedDaysAgo: 6),
        new("Maré Alta — Ribeirão da Ilha", 4, "Atendente de salão", ContractType.Temporary, ExperienceLevel.NoExperience, 1900, null,
            "Finais de semana e feriados durante a temporada",
            "Atendimento no salão do restaurante na alta temporada.",
            "Atender mesas; anotar pedidos; organizar o salão.",
            "Simpatia e disponibilidade aos finais de semana.", null, "Refeição no local e gorjetas.", DeadlineInDays: 20, PublishedDaysAgo: 1),
        new("Maré Alta — Capoeiras", 11, "Auxiliar de limpeza", ContractType.Clt, ExperienceLevel.Auxiliary, 1650, 1800,
            "44h semanais",
            "Limpeza do salão e da cozinha do restaurante de Capoeiras.",
            "Higienizar salão, cozinha e banheiros; recolher o lixo; organizar materiais de limpeza.",
            "Ensino fundamental.", null, "Vale-transporte e refeição no local."),
        new("Maré Alta — Capoeiras", 4, "Cozinheiro(a) de buffet", ContractType.Clt, ExperienceLevel.Junior, 2400, 2800,
            "44h semanais, segunda a sábado",
            "Preparação do buffet por quilo do almoço.",
            "Preparar pratos quentes e saladas; repor o buffet; seguir as normas de segurança alimentar.",
            "Experiência em cozinha.", null, "Refeição no local e vale-transporte.", PublishedDaysAgo: 4),
    ];

    private static Candidate[] CandidateSeeds(string passwordHash, DateOnly today) =>
    [
        new()
        {
            FullName = "Ana Beatriz Teste",
            Phone = "48999990001",
            City = "Florianópolis",
            State = "SC",
            ProfessionalSummary = "Atendente com 3 anos de experiência em varejo, procurando oportunidade perto do Centro.",
            User = new User { Email = $"candidata.ana{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
            Experiences =
            [
                new() { CompanyName = "Loja Exemplo", Position = "Atendente", StartDate = today.AddYears(-3), EndDate = today.AddMonths(-2),
                        Description = "Atendimento ao cliente, caixa e organização de vitrine." },
            ],
            Educations =
            [
                new() { Institution = "Escola Estadual Exemplo", Course = "Ensino médio", Level = EducationLevel.HighSchool,
                        StartDate = today.AddYears(-8), EndDate = today.AddYears(-5) },
            ],
        },
        new()
        {
            FullName = "Bruno Teste Oliveira",
            Phone = "48999990002",
            City = "São José",
            State = "SC",
            ProfessionalSummary = "Estudante de Sistemas de Informação em busca de estágio ou vaga júnior em tecnologia.",
            User = new User { Email = $"candidato.bruno{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
            Educations =
            [
                new() { Institution = "Universidade Exemplo", Course = "Sistemas de Informação", Level = EducationLevel.Undergraduate,
                        StartDate = today.AddYears(-2) },
            ],
        },
        new()
        {
            FullName = "Carla Teste Mendes",
            City = "Palhoça",
            State = "SC",
            ProfessionalSummary = "Procurando o primeiro emprego, com disponibilidade de horário.",
            User = new User { Email = $"candidata.carla{EmailDomain}", PasswordHash = passwordHash, Role = UserRole.Candidate },
        },
    ];
}
