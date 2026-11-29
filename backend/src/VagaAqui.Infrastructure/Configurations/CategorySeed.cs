using VagaAqui.Domain.Entities;

namespace VagaAqui.Infrastructure.Configurations;

/// <summary>Categorias profissionais (dados de referência). Ícones: Material Symbols.</summary>
internal static class CategorySeed
{
    public static readonly Category[] All =
    [
        new() { Id = 1, Name = "Administração e Escritório", Slug = "administracao", Icon = "business_center" },
        new() { Id = 2, Name = "Atendimento ao Cliente", Slug = "atendimento", Icon = "support_agent" },
        new() { Id = 3, Name = "Comércio e Vendas", Slug = "vendas", Icon = "storefront" },
        new() { Id = 4, Name = "Alimentação e Gastronomia", Slug = "alimentacao", Icon = "restaurant" },
        new() { Id = 5, Name = "Saúde", Slug = "saude", Icon = "medical_services" },
        new() { Id = 6, Name = "Educação", Slug = "educacao", Icon = "school" },
        new() { Id = 7, Name = "Tecnologia da Informação", Slug = "tecnologia", Icon = "computer" },
        new() { Id = 8, Name = "Logística e Transporte", Slug = "logistica", Icon = "local_shipping" },
        new() { Id = 9, Name = "Construção e Manutenção", Slug = "construcao", Icon = "construction" },
        new() { Id = 10, Name = "Indústria e Produção", Slug = "industria", Icon = "factory" },
        new() { Id = 11, Name = "Limpeza e Serviços Gerais", Slug = "servicos-gerais", Icon = "cleaning_services" },
        new() { Id = 12, Name = "Beleza e Estética", Slug = "beleza", Icon = "content_cut" },
        new() { Id = 13, Name = "Hotelaria e Turismo", Slug = "hotelaria", Icon = "hotel" },
        new() { Id = 14, Name = "Financeiro e Contábil", Slug = "financeiro", Icon = "account_balance" },
        new() { Id = 15, Name = "Segurança", Slug = "seguranca", Icon = "security" },
        new() { Id = 16, Name = "Marketing e Comunicação", Slug = "marketing", Icon = "campaign" },
    ];
}
