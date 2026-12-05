// ============================================================================
// LogiPulse BI - Power Query (M) Ingestion Scripts for Power BI Desktop
// Usage: Power BI Desktop -> Home -> Get Data -> Blank Query -> Advanced Editor
// ============================================================================

// 1. FactShipments (Live from Node.js + MongoDB API)
let
    Source = Json.Document(Web.Contents("http://localhost:5000/api/powerbi/shipments")),
    #"Converted to Table" = Table.FromList(Source, Splitter.SplitByNothing(), null, null, ExtraValues.Error),
    #"Expanded Records" = Table.ExpandRecordColumn(#"Converted to Table", "Column1", {
        "ShipmentID", "OrderDate", "ShipDate", "PromisedDeliveryDate", "ActualDeliveryDate",
        "YearMonth", "OriginCity", "OriginRegion", "OriginFacility",
        "DestinationCity", "DestinationRegion", "DestinationFacility",
        "Lane", "Carrier", "TransportMode", "ProductCategory", "CustomerSegment",
        "WeightKg", "VolumeCbm", "DistanceKm", "PalletCount", "LoadUtilizationPct",
        "ShippingCostUsd", "FuelSurchargeUsd", "CustomsDelayCostUsd", "TotalCostUsd",
        "OrderValueUsd", "Status", "OnTimeFlag", "InFullFlag", "OTIFFlag",
        "PromisedTransitDays", "ActualTransitDays", "DelayDays", "DelayReason",
        "CostPerKg", "CostPerKm", "CostPerTonKm", "FreightToValuePct", "CO2Kg"
    }),
    #"Changed Type" = Table.TransformColumnTypes(#"Expanded Records", {
        {"OrderDate", type date},
        {"ShipDate", type date},
        {"PromisedDeliveryDate", type date},
        {"ActualDeliveryDate", type date},
        {"WeightKg", type number},
        {"VolumeCbm", type number},
        {"DistanceKm", type number},
        {"PalletCount", Int64.Type},
        {"LoadUtilizationPct", type number},
        {"ShippingCostUsd", Currency.Type},
        {"FuelSurchargeUsd", Currency.Type},
        {"CustomsDelayCostUsd", Currency.Type},
        {"TotalCostUsd", Currency.Type},
        {"OrderValueUsd", Currency.Type},
        {"OnTimeFlag", Int64.Type},
        {"InFullFlag", Int64.Type},
        {"OTIFFlag", Int64.Type},
        {"PromisedTransitDays", type number},
        {"ActualTransitDays", type number},
        {"DelayDays", type number},
        {"CostPerKg", type number},
        {"CostPerKm", type number},
        {"CostPerTonKm", type number},
        {"FreightToValuePct", type number},
        {"CO2Kg", type number}
    })
in
    #"Changed Type"

// ----------------------------------------------------------------------------
// 2. DimCarrier (SLA Benchmarks from MongoDB CarrierTarget collection)
// Create a second Blank Query named "DimCarrier" and paste below:
// ----------------------------------------------------------------------------
/*
let
    Source = Json.Document(Web.Contents("http://localhost:5000/api/powerbi/carrier-targets")),
    #"Converted to Table" = Table.FromList(Source, Splitter.SplitByNothing(), null, null, ExtraValues.Error),
    #"Expanded Records" = Table.ExpandRecordColumn(#"Converted to Table", "Column1", {
        "Carrier", "PrimaryMode", "TargetOTDPct", "TargetCostPerKg",
        "TargetUtilizationPct", "ContractAnnualVolume", "AccountTier"
    }),
    #"Changed Type" = Table.TransformColumnTypes(#"Expanded Records", {
        {"TargetOTDPct", type number},
        {"TargetCostPerKg", Currency.Type},
        {"TargetUtilizationPct", type number},
        {"ContractAnnualVolume", Int64.Type}
    })
in
    #"Changed Type"
*/
